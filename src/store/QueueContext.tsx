import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_QUEULESS_STATE } from '../data/seedData';
import type {
  ApprovalStatus,
  Branch,
  Counter,
  Department,
  FeedbackItem,
  NotificationItem,
  OrgCategory,
  Organization,
  Profile,
  QueueItem,
  QueueStatus,
  QueuelessState,
  ServiceItem,
  StaffAssignment,
  TokenItem,
  TokenStatus,
  UserRole,
} from '../types/queueless';
import { VALID_STATUS_TRANSITIONS } from '../types/queueless';

const STORAGE_KEY = 'queueless_frontend_state_v1';
const USER_STORAGE_KEY = 'queueless_current_user_v1';
const CHANNEL_NAME = 'queueless_live_sync_v1';

function generateId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${rand}`;
}

function generateVerificationCode(): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `QLV-${hex}`;
}

export interface QueueMetrics {
  queue: QueueItem;
  organization: Organization | undefined;
  branch: Branch | undefined;
  department: Department | undefined;
  service: ServiceItem | undefined;
  currentlyServing: TokenItem | undefined;
  currentlyCalled: TokenItem | undefined;
  waitingTokens: TokenItem[];
  completedCount: number;
  cancelledCount: number;
  missedCount: number;
  activeCountersCount: number;
  avgServiceMinutes: number;
  estimatedWaitMinutes: number;
  remainingCapacity: number;
}

export interface TokenPositionInfo {
  peopleAhead: number;
  estimatedWaitMinutes: number;
  currentlyServingNumber: string;
  activeCountersCount: number;
  counterName?: string;
}

interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface QueueContextValue {
  state: QueuelessState;
  currentUser: Profile | null;
  loginAsRole: (role: UserRole) => Profile;
  loginWithCredentials: (email: string, fullName?: string, role?: UserRole) => ActionResult<Profile>;
  registerAccount: (payload: {
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
  }) => ActionResult<Profile>;
  logout: () => void;
  updateProfile: (updates: Partial<Pick<Profile, 'fullName' | 'phone' | 'accessibilityNeeds' | 'browserNotificationsEnabled'>>) => void;

  // Derived real-time helpers
  getQueueMetrics: (queueId: string) => QueueMetrics | null;
  getTokenPosition: (tokenId: string) => TokenPositionInfo;
  verifyQrCode: (code: string) => ActionResult<TokenItem>;

  // Customer & Guest Token Engine
  joinQueue: (payload: {
    queueId: string;
    priorityCategory?: string;
    priorityLevel?: number;
    guestName?: string;
    guestPhone?: string;
  }) => ActionResult<TokenItem>;
  cancelToken: (tokenId: string) => ActionResult;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  submitFeedback: (payload: {
    organizationId: string;
    branchId?: string;
    tokenId?: string;
    rating: number;
    category: FeedbackItem['category'];
    comment: string;
  }) => ActionResult<FeedbackItem>;

  // Staff / Operator Engine
  callNextToken: (queueId: string, counterId?: string) => ActionResult<TokenItem>;
  recallToken: (tokenId: string) => ActionResult;
  startServingToken: (tokenId: string, counterId?: string) => ActionResult;
  completeToken: (tokenId: string) => ActionResult;
  skipOrMissToken: (tokenId: string, mode: 'skipped' | 'missed') => ActionResult;
  transferToken: (tokenId: string, targetQueueId: string) => ActionResult<TokenItem>;
  setQueueStatus: (queueId: string, status: QueueStatus) => ActionResult;

  // Organisation Admin Management
  registerOrganization: (payload: {
    name: string;
    category: OrgCategory;
    description: string;
    address: string;
    phone: string;
    email: string;
    operatingHours: string;
    branchName: string;
    city: string;
  }) => ActionResult<Organization>;
  updateOrganization: (orgId: string, updates: Partial<Organization>) => ActionResult;
  addBranch: (payload: Omit<Branch, 'id'>) => ActionResult<Branch>;
  toggleBranchActive: (branchId: string) => void;
  addDepartment: (payload: Omit<Department, 'id'>) => ActionResult<Department>;
  addServiceAndQueue: (payload: Omit<ServiceItem, 'id'>) => ActionResult<{ service: ServiceItem; queue: QueueItem }>;
  toggleServiceActive: (serviceId: string) => void;
  addCounter: (payload: Omit<Counter, 'id'>) => ActionResult<Counter>;
  toggleCounterActive: (counterId: string) => void;
  addStaffMember: (payload: {
    organizationId: string;
    staffName: string;
    staffEmail: string;
    branchId: string;
    departmentId: string;
    counterId?: string;
  }) => ActionResult<StaffAssignment>;
  toggleStaffActive: (assignmentId: string) => void;
  updateQueueSettings: (queueId: string, updates: Partial<Pick<QueueItem, 'dailyLimit' | 'openTime' | 'closeTime' | 'notifyAheadThresholds' | 'status'>>) => void;

  // Super Admin Management
  setOrganizationApproval: (orgId: string, status: ApprovalStatus) => void;
  toggleUserSuspended: (profileId: string) => void;
  updateFeedbackStatus: (feedbackId: string, status: FeedbackItem['status']) => void;
  resetDemoData: () => void;
}

const QueueContext = createContext<QueueContextValue | null>(null);

function loadInitialState(): QueuelessState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_QUEULESS_STATE;
    const parsed = JSON.parse(raw) as QueuelessState;
    if (!parsed || !Array.isArray(parsed.organizations) || !Array.isArray(parsed.queues)) {
      return INITIAL_QUEULESS_STATE;
    }
    return parsed;
  } catch {
    return INITIAL_QUEULESS_STATE;
  }
}

function loadInitialUser(state: QueuelessState): Profile | null {
  try {
    const rawId = localStorage.getItem(USER_STORAGE_KEY);
    if (!rawId) return null;
    return state.profiles.find((p) => p.id === rawId) ?? null;
  } catch {
    return null;
  }
}

function sortEligibleTokens(tokens: TokenItem[]): TokenItem[] {
  return [...tokens].sort((a, b) => {
    if (b.priorityLevel !== a.priorityLevel) return b.priorityLevel - a.priorityLevel;
    return a.sequenceNumber - b.sequenceNumber;
  });
}

function triggerBrowserNotification(title: string, body: string, enabled?: boolean) {
  if (!enabled || typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, { body });
    } catch {
      // Ignore notification sandbox restrictions
    }
  }
}

export function QueueProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<QueuelessState>(() => loadInitialState());
  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    const init = loadInitialState();
    return loadInitialUser(init)?.id ?? null;
  });

  const currentUser = useMemo(
    () => state.profiles.find((p) => p.id === currentUserId) ?? null,
    [state.profiles, currentUserId]
  );

  // Persist to localStorage & broadcast live updates across tabs
  const commitState = useCallback((updater: (prev: QueuelessState) => QueuelessState) => {
    setState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        if (typeof BroadcastChannel !== 'undefined') {
          const ch = new BroadcastChannel(CHANNEL_NAME);
          ch.postMessage({ type: 'STATE_SYNC', state: next });
          ch.close();
        }
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, []);

  // Listen for real-time updates from other tabs (e.g. Staff Console -> Customer / Display Screen)
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const ch = new BroadcastChannel(CHANNEL_NAME);
    ch.onmessage = (event) => {
      if (event.data?.type === 'STATE_SYNC' && event.data?.state) {
        setState(event.data.state as QueuelessState);
      }
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          setState(JSON.parse(e.newValue) as QueuelessState);
        } catch {
          // Ignore malformed JSON
        }
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      ch.close();
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const persistCurrentUser = useCallback((id: string | null) => {
    setCurrentUserId(id);
    try {
      if (id) localStorage.setItem(USER_STORAGE_KEY, id);
      else localStorage.removeItem(USER_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const loginAsRole = useCallback(
    (role: UserRole): Profile => {
      const match =
        state.profiles.find((p) => p.role === role && !p.isSuspended) ?? state.profiles[0];
      persistCurrentUser(match.id);
      return match;
    },
    [state.profiles, persistCurrentUser]
  );

  const loginWithCredentials = useCallback(
    (email: string, fullName?: string, role: UserRole = 'customer'): ActionResult<Profile> => {
      const normalized = email.trim().toLowerCase();
      if (!normalized || !normalized.includes('@')) {
        return { ok: false, error: 'Please enter a valid email address.' };
      }
      const existing = state.profiles.find((p) => p.email.toLowerCase() === normalized);
      if (existing) {
        if (existing.isSuspended) {
          return { ok: false, error: 'This account has been suspended by a platform administrator.' };
        }
        persistCurrentUser(existing.id);
        return { ok: true, data: existing };
      }
      const created: Profile = {
        id: generateId('prof'),
        email: normalized,
        fullName: fullName?.trim() || normalized.split('@')[0].replace(/[._]/g, ' '),
        phone: '+91 98200 11223',
        role,
        isSuspended: false,
        browserNotificationsEnabled: false,
        organizationId: role === 'org_admin' || role === 'staff' ? 'org-hospital-1' : undefined,
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        profiles: [created, ...prev.profiles],
      }));
      persistCurrentUser(created.id);
      return { ok: true, data: created };
    },
    [state.profiles, commitState, persistCurrentUser]
  );

  const registerAccount = useCallback(
    (payload: { fullName: string; email: string; phone: string; role: UserRole }): ActionResult<Profile> => {
      const normalized = payload.email.trim().toLowerCase();
      if (!payload.fullName.trim()) return { ok: false, error: 'Full name is required.' };
      if (!normalized.includes('@')) return { ok: false, error: 'Valid email is required.' };
      const existing = state.profiles.find((p) => p.email.toLowerCase() === normalized);
      if (existing) {
        return { ok: false, error: 'An account with this email already exists. Please log in.' };
      }
      const created: Profile = {
        id: generateId('prof'),
        email: normalized,
        fullName: payload.fullName.trim(),
        phone: payload.phone.trim() || '+91 98200 10101',
        role: payload.role,
        isSuspended: false,
        browserNotificationsEnabled: false,
        organizationId: payload.role === 'org_admin' || payload.role === 'staff' ? 'org-hospital-1' : undefined,
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        profiles: [created, ...prev.profiles],
        auditLogs: [
          {
            id: generateId('aud'),
            actorName: created.fullName,
            actorEmail: created.email,
            actorRole: created.role,
            action: 'ACCOUNT_REGISTERED',
            entityType: 'profile',
            entityId: created.id,
            details: `New ${created.role} account registered.`,
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      }));
      persistCurrentUser(created.id);
      return { ok: true, data: created };
    },
    [state.profiles, commitState, persistCurrentUser]
  );

  const logout = useCallback(() => {
    persistCurrentUser(null);
  }, [persistCurrentUser]);

  const updateProfile = useCallback(
    (updates: Partial<Pick<Profile, 'fullName' | 'phone' | 'accessibilityNeeds' | 'browserNotificationsEnabled'>>) => {
      if (!currentUserId) return;
      commitState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === currentUserId ? { ...p, ...updates } : p)),
      }));
    },
    [currentUserId, commitState]
  );

  // Derived real-time queue metrics
  const getQueueMetrics = useCallback(
    (queueId: string): QueueMetrics | null => {
      const queue = state.queues.find((q) => q.id === queueId);
      if (!queue) return null;
      const organization = state.organizations.find((o) => o.id === queue.organizationId);
      const branch = state.branches.find((b) => b.id === queue.branchId);
      const department = state.departments.find((d) => d.id === queue.departmentId);
      const service = state.services.find((s) => s.id === queue.serviceId);
      const qTokens = state.tokens.filter((t) => t.queueId === queueId);

      const currentlyServing = qTokens.find((t) => t.status === 'serving');
      const currentlyCalled = qTokens.find((t) => t.status === 'called');
      const waitingTokens = sortEligibleTokens(
        qTokens.filter((t) => t.status === 'waiting' || t.status === 'notified')
      );
      const completedTokens = qTokens.filter((t) => t.status === 'completed');
      const cancelledCount = qTokens.filter((t) => t.status === 'cancelled').length;
      const missedCount = qTokens.filter((t) => t.status === 'missed' || t.status === 'skipped').length;

      const activeCountersCount = Math.max(
        1,
        state.counters.filter((c) => c.departmentId === queue.departmentId && c.isActive).length
      );

      // Blend historical completed durations with configured average
      const completedDurationsSec = completedTokens
        .filter((t) => t.servingStartedAt && t.completedAt)
        .map((t) => (new Date(t.completedAt!).getTime() - new Date(t.servingStartedAt!).getTime()) / 1000)
        .filter((sec) => sec > 30 && sec < 3600);

      const configuredMinutes = service?.avgDurationMinutes ?? Math.round(queue.avgServiceSeconds / 60);
      const avgServiceMinutes =
        completedDurationsSec.length >= 2
          ? Math.max(
              1,
              Math.round(
                (completedDurationsSec.reduce((a, b) => a + b, 0) / completedDurationsSec.length / 60 +
                  configuredMinutes) /
                  2
              )
            )
          : configuredMinutes;

      const estimatedWaitMinutes = Math.round(
        (waitingTokens.length * avgServiceMinutes) / activeCountersCount
      );

      return {
        queue,
        organization,
        branch,
        department,
        service,
        currentlyServing: currentlyServing ?? currentlyCalled,
        currentlyCalled,
        waitingTokens,
        completedCount: completedTokens.length,
        cancelledCount,
        missedCount,
        activeCountersCount,
        avgServiceMinutes,
        estimatedWaitMinutes,
        remainingCapacity: Math.max(0, queue.dailyLimit - queue.lastSequenceNumber),
      };
    },
    [state]
  );

  const getTokenPosition = useCallback(
    (tokenId: string): TokenPositionInfo => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) {
        return {
          peopleAhead: 0,
          estimatedWaitMinutes: 0,
          currentlyServingNumber: '—',
          activeCountersCount: 1,
        };
      }
      const metrics = getQueueMetrics(token.queueId);
      const counter = token.counterId
        ? state.counters.find((c) => c.id === token.counterId)
        : undefined;

      if (!metrics) {
        return {
          peopleAhead: 0,
          estimatedWaitMinutes: 0,
          currentlyServingNumber: '—',
          activeCountersCount: 1,
          counterName: counter ? `${counter.name} (${counter.counterNumber})` : undefined,
        };
      }

      const idx = metrics.waitingTokens.findIndex((t) => t.id === token.id);
      const peopleAhead = idx >= 0 ? idx : 0;
      const estimatedWaitMinutes =
        token.status === 'called' || token.status === 'serving'
          ? 0
          : Math.max(
              peopleAhead > 0 ? 1 : 0,
              Math.round(
                ((peopleAhead + (metrics.currentlyServing ? 0.5 : 0)) * metrics.avgServiceMinutes) /
                  metrics.activeCountersCount
              )
            );

      return {
        peopleAhead,
        estimatedWaitMinutes,
        currentlyServingNumber: metrics.currentlyServing?.tokenNumber ?? 'None',
        activeCountersCount: metrics.activeCountersCount,
        counterName: counter ? `${counter.name} (${counter.counterNumber})` : undefined,
      };
    },
    [state.tokens, state.counters, getQueueMetrics]
  );

  const verifyQrCode = useCallback(
    (code: string): ActionResult<TokenItem> => {
      const trimmed = code.trim().toUpperCase();
      if (!trimmed) return { ok: false, error: 'Enter a token verification code.' };
      const match = state.tokens.find(
        (t) =>
          t.verificationCode.toUpperCase() === trimmed ||
          t.tokenNumber.toUpperCase() === trimmed
      );
      if (!match) {
        return { ok: false, error: 'No valid token matches this verification reference.' };
      }
      return { ok: true, data: match };
    },
    [state.tokens]
  );

  const joinQueue = useCallback(
    (payload: {
      queueId: string;
      priorityCategory?: string;
      priorityLevel?: number;
      guestName?: string;
      guestPhone?: string;
    }): ActionResult<TokenItem> => {
      const queue = state.queues.find((q) => q.id === payload.queueId);
      if (!queue) return { ok: false, error: 'Selected queue was not found.' };
      if (queue.status !== 'open') {
        return {
          ok: false,
          error:
            queue.status === 'paused'
              ? 'This queue is temporarily paused by staff. Please try again shortly.'
              : 'This queue is currently closed.',
        };
      }
      if (queue.lastSequenceNumber >= queue.dailyLimit) {
        return { ok: false, error: 'Daily token capacity has been reached for this queue.' };
      }

      const service = state.services.find((s) => s.id === queue.serviceId);
      const org = state.organizations.find((o) => o.id === queue.organizationId);
      if (!service || !org) return { ok: false, error: 'Service configuration missing.' };

      const isGuest = !currentUser;
      if (isGuest && (!org.guestJoinEnabled || !service.allowGuestJoin)) {
        return { ok: false, error: 'Please sign in to join this queue.' };
      }
      if (isGuest && !payload.guestName?.trim()) {
        return { ok: false, error: 'Please enter your name to receive a guest token.' };
      }

      // Prevent duplicate active token in the same queue for a signed-in user
      if (currentUser) {
        const alreadyActive = state.tokens.find(
          (t) =>
            t.queueId === queue.id &&
            t.customerId === currentUser.id &&
            ['waiting', 'notified', 'called', 'serving'].includes(t.status)
        );
        if (alreadyActive) {
          return {
            ok: false,
            error: `You already hold active token ${alreadyActive.tokenNumber} in this queue.`,
          };
        }
      }

      const nextSeq = queue.lastSequenceNumber + 1;
      const tokenNumber = `${service.prefix.toUpperCase()}-${String(nextSeq).padStart(3, '0')}`;
      const now = new Date().toISOString();
      const newToken: TokenItem = {
        id: generateId('tok'),
        queueId: queue.id,
        organizationId: queue.organizationId,
        branchId: queue.branchId,
        departmentId: queue.departmentId,
        serviceId: queue.serviceId,
        customerId: currentUser?.id,
        customerName: currentUser ? currentUser.fullName : payload.guestName!.trim(),
        customerPhone: currentUser ? currentUser.phone : payload.guestPhone?.trim(),
        tokenNumber,
        sequenceNumber: nextSeq,
        verificationCode: generateVerificationCode(),
        status: 'waiting',
        priorityLevel: payload.priorityLevel ?? 0,
        priorityCategory: payload.priorityCategory ?? 'standard',
        createdAt: now,
        updatedAt: now,
      };

      const newNotification: NotificationItem | null = currentUser
        ? {
            id: generateId('not'),
            profileId: currentUser.id,
            tokenId: newToken.id,
            queueId: queue.id,
            type: 'token_generated',
            title: `Token ${tokenNumber} Confirmed`,
            message: `Joined ${service.name} at ${org.name}. Track your turn live from Active Tokens.`,
            isRead: false,
            createdAt: now,
          }
        : null;

      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) =>
          q.id === queue.id ? { ...q, lastSequenceNumber: nextSeq } : q
        ),
        tokens: [...prev.tokens, newToken],
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: queue.id,
            tokenId: newToken.id,
            actorName: newToken.customerName,
            eventType: 'token_generated',
            toStatus: 'waiting',
            details: `Issued digital token ${tokenNumber} (${newToken.priorityCategory}).`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: newNotification
          ? [newNotification, ...prev.notifications]
          : prev.notifications,
      }));

      if (newNotification) {
        triggerBrowserNotification(
          newNotification.title,
          newNotification.message,
          currentUser?.browserNotificationsEnabled
        );
      }

      return { ok: true, data: newToken };
    },
    [state, currentUser, commitState]
  );

  const cancelToken = useCallback(
    (tokenId: string): ActionResult => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) return { ok: false, error: 'Token not found.' };
      if (!VALID_STATUS_TRANSITIONS[token.status].includes('cancelled')) {
        return { ok: false, error: `Token cannot be cancelled when status is ${token.status}.` };
      }
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        tokens: prev.tokens.map((t) =>
          t.id === tokenId ? { ...t, status: 'cancelled', updatedAt: now } : t
        ),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? token.customerName,
            eventType: 'token_cancelled',
            fromStatus: token.status,
            toStatus: 'cancelled',
            details: `Token ${token.tokenNumber} was cancelled without sequence reuse.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: token.customerId
          ? [
              {
                id: generateId('not'),
                profileId: token.customerId,
                tokenId: token.id,
                queueId: token.queueId,
                type: 'cancelled',
                title: `Token ${token.tokenNumber} Cancelled`,
                message: 'Your spot in the queue has been released.',
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      return { ok: true };
    },
    [state.tokens, currentUser, commitState]
  );

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      commitState((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) =>
          n.id === notificationId ? { ...n, isRead: true } : n
        ),
      }));
    },
    [commitState]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUserId) return;
    commitState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.profileId === currentUserId ? { ...n, isRead: true } : n
      ),
    }));
  }, [currentUserId, commitState]);

  const submitFeedback = useCallback(
    (payload: {
      organizationId: string;
      branchId?: string;
      tokenId?: string;
      rating: number;
      category: FeedbackItem['category'];
      comment: string;
    }): ActionResult<FeedbackItem> => {
      if (!currentUser) return { ok: false, error: 'Sign in to submit feedback.' };
      if (payload.rating < 1 || payload.rating > 5) {
        return { ok: false, error: 'Rating must be between 1 and 5.' };
      }
      const item: FeedbackItem = {
        id: generateId('fb'),
        organizationId: payload.organizationId,
        branchId: payload.branchId,
        tokenId: payload.tokenId,
        customerId: currentUser.id,
        customerName: currentUser.fullName,
        rating: payload.rating,
        category: payload.category,
        comment: payload.comment.trim(),
        status: 'open',
        createdAt: new Date().toISOString(),
      };
      commitState((prev) => ({
        ...prev,
        feedback: [item, ...prev.feedback],
      }));
      return { ok: true, data: item };
    },
    [currentUser, commitState]
  );

  // Staff Operations
  const callNextToken = useCallback(
    (queueId: string, counterId?: string): ActionResult<TokenItem> => {
      const queue = state.queues.find((q) => q.id === queueId);
      if (!queue) return { ok: false, error: 'Queue not found.' };
      if (queue.status !== 'open') {
        return { ok: false, error: 'Resume or open this queue before calling the next token.' };
      }
      const eligible = sortEligibleTokens(
        state.tokens.filter(
          (t) => t.queueId === queueId && (t.status === 'waiting' || t.status === 'notified')
        )
      );
      if (eligible.length === 0) {
        return { ok: false, error: 'No waiting tokens left in this queue.' };
      }

      const nextToken = eligible[0];
      const assignedCounter =
        state.counters.find((c) => c.id === counterId) ??
        state.counters.find((c) => c.departmentId === queue.departmentId && c.isActive);
      const now = new Date().toISOString();

      // Check approaching notifications for remaining waiting tokens
      const remaining = eligible.slice(1);
      const thresholds = queue.notifyAheadThresholds ?? [5, 2];
      const addedNotifications: NotificationItem[] = [];
      const tokensToNotify = new Set<string>();

      if (nextToken.customerId) {
        addedNotifications.push({
          id: generateId('not'),
          profileId: nextToken.customerId,
          tokenId: nextToken.id,
          queueId,
          type: 'called',
          title: `Token ${nextToken.tokenNumber} Called!`,
          message: assignedCounter
            ? `Please proceed immediately to ${assignedCounter.name} (${assignedCounter.counterNumber}).`
            : 'Please proceed to your service counter now.',
          isRead: false,
          createdAt: now,
        });
      }

      remaining.forEach((tok, idx) => {
        const ahead = idx + 1; // 1 means next after currently called
        if (thresholds.includes(ahead) && tok.customerId) {
          tokensToNotify.add(tok.id);
          addedNotifications.push({
            id: generateId('not'),
            profileId: tok.customerId,
            tokenId: tok.id,
            queueId,
            type: 'approaching',
            title: `Token ${tok.tokenNumber}: ${ahead} Ahead`,
            message: `Only ${ahead} eligible ${ahead === 1 ? 'person is' : 'people are'} ahead of you. Please stay nearby.`,
            isRead: false,
            createdAt: now,
          });
        }
      });

      const updatedToken: TokenItem = {
        ...nextToken,
        status: 'called',
        counterId: assignedCounter?.id,
        servedByStaffId: currentUser?.id,
        calledAt: now,
        updatedAt: now,
      };

      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) =>
          q.id === queueId ? { ...q, currentTokenId: nextToken.id } : q
        ),
        tokens: prev.tokens.map((t) => {
          if (t.id === nextToken.id) return updatedToken;
          if (tokensToNotify.has(t.id) && t.status === 'waiting') {
            return { ...t, status: 'notified', updatedAt: now };
          }
          return t;
        }),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId,
            tokenId: nextToken.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: 'token_called',
            fromStatus: nextToken.status,
            toStatus: 'called',
            details: `Called ${nextToken.tokenNumber}${assignedCounter ? ` to ${assignedCounter.counterNumber}` : ''}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: [...addedNotifications, ...prev.notifications],
        auditLogs: [
          {
            id: generateId('aud'),
            actorName: currentUser?.fullName ?? 'Operator',
            actorEmail: currentUser?.email ?? 'staff@queueless.app',
            actorRole: currentUser?.role ?? 'staff',
            organizationId: queue.organizationId,
            action: 'CALL_NEXT_TOKEN',
            entityType: 'token',
            entityId: nextToken.id,
            details: `Called token ${nextToken.tokenNumber}.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));

      return { ok: true, data: updatedToken };
    },
    [state, currentUser, commitState]
  );

  const recallToken = useCallback(
    (tokenId: string): ActionResult => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) return { ok: false, error: 'Token not found.' };
      if (!['called', 'missed', 'skipped'].includes(token.status)) {
        return { ok: false, error: 'Only called, missed, or skipped tokens can be recalled.' };
      }
      const now = new Date().toISOString();
      const counter = state.counters.find((c) => c.id === token.counterId);
      commitState((prev) => ({
        ...prev,
        tokens: prev.tokens.map((t) =>
          t.id === tokenId ? { ...t, status: 'called', calledAt: now, updatedAt: now } : t
        ),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: 'token_recalled',
            fromStatus: token.status,
            toStatus: 'called',
            details: `Recalled ${token.tokenNumber}${counter ? ` to ${counter.counterNumber}` : ''}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: token.customerId
          ? [
              {
                id: generateId('not'),
                profileId: token.customerId,
                tokenId: token.id,
                queueId: token.queueId,
                type: 'called',
                title: `Final Call — Token ${token.tokenNumber}`,
                message: `Your token is being recalled${counter ? ` at ${counter.name} (${counter.counterNumber})` : ''}.`,
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      return { ok: true };
    },
    [state.tokens, state.counters, currentUser, commitState]
  );

  const startServingToken = useCallback(
    (tokenId: string, counterId?: string): ActionResult => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) return { ok: false, error: 'Token not found.' };
      if (!VALID_STATUS_TRANSITIONS[token.status].includes('serving')) {
        return { ok: false, error: 'Token must be called before starting service.' };
      }
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) =>
          q.id === token.queueId ? { ...q, currentTokenId: token.id } : q
        ),
        tokens: prev.tokens.map((t) =>
          t.id === tokenId
            ? {
                ...t,
                status: 'serving',
                counterId: counterId ?? t.counterId,
                servedByStaffId: currentUser?.id ?? t.servedByStaffId,
                servingStartedAt: now,
                updatedAt: now,
              }
            : t
        ),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: 'service_started',
            fromStatus: token.status,
            toStatus: 'serving',
            details: `Started service for ${token.tokenNumber}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
      }));
      return { ok: true };
    },
    [state.tokens, currentUser, commitState]
  );

  const completeToken = useCallback(
    (tokenId: string): ActionResult => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) return { ok: false, error: 'Token not found.' };
      if (!VALID_STATUS_TRANSITIONS[token.status].includes('completed')) {
        return { ok: false, error: 'Only tokens currently being served can be completed.' };
      }
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        tokens: prev.tokens.map((t) =>
          t.id === tokenId ? { ...t, status: 'completed', completedAt: now, updatedAt: now } : t
        ),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: 'token_completed',
            fromStatus: token.status,
            toStatus: 'completed',
            details: `Completed service for ${token.tokenNumber}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: token.customerId
          ? [
              {
                id: generateId('not'),
                profileId: token.customerId,
                tokenId: token.id,
                queueId: token.queueId,
                type: 'completed',
                title: `Service Completed — ${token.tokenNumber}`,
                message: 'Your service session has been marked complete. Share feedback anytime from Token History.',
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      return { ok: true };
    },
    [state.tokens, currentUser, commitState]
  );

  const skipOrMissToken = useCallback(
    (tokenId: string, mode: 'skipped' | 'missed'): ActionResult => {
      const token = state.tokens.find((t) => t.id === tokenId);
      if (!token) return { ok: false, error: 'Token not found.' };
      if (!VALID_STATUS_TRANSITIONS[token.status].includes(mode)) {
        return { ok: false, error: `Cannot mark token as ${mode} from ${token.status}.` };
      }
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        tokens: prev.tokens.map((t) =>
          t.id === tokenId ? { ...t, status: mode, updatedAt: now } : t
        ),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: `token_${mode}`,
            fromStatus: token.status,
            toStatus: mode,
            details: `Marked ${token.tokenNumber} as ${mode}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: token.customerId
          ? [
              {
                id: generateId('not'),
                profileId: token.customerId,
                tokenId: token.id,
                queueId: token.queueId,
                type: 'missed',
                title: `Token ${token.tokenNumber} ${mode === 'missed' ? 'Missed' : 'Skipped'}`,
                message: 'You were not present at the counter when called. Contact reception for a recall.',
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));
      return { ok: true };
    },
    [state.tokens, currentUser, commitState]
  );

  const transferToken = useCallback(
    (tokenId: string, targetQueueId: string): ActionResult<TokenItem> => {
      const token = state.tokens.find((t) => t.id === tokenId);
      const targetQueue = state.queues.find((q) => q.id === targetQueueId);
      if (!token || !targetQueue) return { ok: false, error: 'Source token or target queue missing.' };
      if (token.queueId === targetQueueId) {
        return { ok: false, error: 'Select a different destination queue.' };
      }
      if (!VALID_STATUS_TRANSITIONS[token.status].includes('transferred')) {
        return { ok: false, error: `Cannot transfer token in ${token.status} state.` };
      }
      const targetService = state.services.find((s) => s.id === targetQueue.serviceId);
      if (!targetService) return { ok: false, error: 'Target service missing.' };

      const nextSeq = targetQueue.lastSequenceNumber + 1;
      const newTokenNumber = `${targetService.prefix.toUpperCase()}-${String(nextSeq).padStart(3, '0')}`;
      const now = new Date().toISOString();

      const transferredToken: TokenItem = {
        id: generateId('tok'),
        queueId: targetQueue.id,
        organizationId: targetQueue.organizationId,
        branchId: targetQueue.branchId,
        departmentId: targetQueue.departmentId,
        serviceId: targetQueue.serviceId,
        customerId: token.customerId,
        customerName: token.customerName,
        customerPhone: token.customerPhone,
        tokenNumber: newTokenNumber,
        sequenceNumber: nextSeq,
        verificationCode: generateVerificationCode(),
        status: 'waiting',
        priorityLevel: Math.max(token.priorityLevel, 1),
        priorityCategory: 'transferred_priority',
        transferredFromQueueId: token.queueId,
        createdAt: now,
        updatedAt: now,
      };

      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) =>
          q.id === targetQueue.id ? { ...q, lastSequenceNumber: nextSeq } : q
        ),
        tokens: [
          ...prev.tokens.map((t) =>
            t.id === tokenId ? { ...t, status: 'transferred' as TokenStatus, updatedAt: now } : t
          ),
          transferredToken,
        ],
        queueEvents: [
          {
            id: generateId('ev'),
            queueId: token.queueId,
            tokenId: token.id,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: 'token_transferred',
            fromStatus: token.status,
            toStatus: 'transferred',
            details: `Transferred ${token.tokenNumber} -> ${newTokenNumber} (${targetService.name}).`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
        notifications: token.customerId
          ? [
              {
                id: generateId('not'),
                profileId: token.customerId,
                tokenId: transferredToken.id,
                queueId: targetQueue.id,
                type: 'system',
                title: `Token Transferred to ${targetService.name}`,
                message: `Your new priority token number is ${newTokenNumber}.`,
                isRead: false,
                createdAt: now,
              },
              ...prev.notifications,
            ]
          : prev.notifications,
      }));

      return { ok: true, data: transferredToken };
    },
    [state.tokens, state.queues, state.services, currentUser, commitState]
  );

  const setQueueStatus = useCallback(
    (queueId: string, status: QueueStatus): ActionResult => {
      const queue = state.queues.find((q) => q.id === queueId);
      if (!queue) return { ok: false, error: 'Queue not found.' };
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) => (q.id === queueId ? { ...q, status } : q)),
        queueEvents: [
          {
            id: generateId('ev'),
            queueId,
            actorName: currentUser?.fullName ?? 'Operator',
            eventType: `queue_${status}`,
            fromStatus: queue.status,
            toStatus: status,
            details: `Queue status changed from ${queue.status} to ${status}.`,
            createdAt: now,
          },
          ...prev.queueEvents,
        ],
      }));
      return { ok: true };
    },
    [state.queues, currentUser, commitState]
  );

  // Organization Admin CRUD
  const registerOrganization = useCallback(
    (payload: {
      name: string;
      category: OrgCategory;
      description: string;
      address: string;
      phone: string;
      email: string;
      operatingHours: string;
      branchName: string;
      city: string;
    }): ActionResult<Organization> => {
      if (!payload.name.trim()) return { ok: false, error: 'Organisation name is required.' };
      const now = new Date().toISOString();
      const orgId = generateId('org');
      const slug = payload.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const org: Organization = {
        id: orgId,
        name: payload.name.trim(),
        slug: `${slug}-${orgId.slice(-4)}`,
        category: payload.category,
        description: payload.description.trim() || 'Digital queue enabled service centre.',
        address: payload.address.trim(),
        phone: payload.phone.trim(),
        email: payload.email.trim(),
        operatingHours: payload.operatingHours.trim() || 'Mon–Fri · 09:00 – 17:00',
        approvalStatus: 'pending',
        guestJoinEnabled: true,
        priorityCategories: [
          { key: 'standard', label: 'Standard', level: 0, enabled: true },
          { key: 'accessibility', label: 'Senior / Accessibility', level: 1, enabled: true },
        ],
        notifyThresholds: [5, 2],
        missedTokenPolicy: 'skip_after_recall',
        createdAt: now,
      };
      const branch: Branch = {
        id: generateId('br'),
        organizationId: orgId,
        name: payload.branchName.trim() || 'Main Branch',
        code: `${slug.slice(0, 3).toUpperCase()}-01`,
        address: payload.address.trim(),
        city: payload.city.trim() || 'Metro City',
        phone: payload.phone.trim(),
        openTime: '09:00',
        closeTime: '17:00',
        isActive: true,
      };

      commitState((prev) => ({
        ...prev,
        organizations: [org, ...prev.organizations],
        branches: [...prev.branches, branch],
        auditLogs: [
          {
            id: generateId('aud'),
            actorName: currentUser?.fullName ?? payload.email,
            actorEmail: currentUser?.email ?? payload.email,
            actorRole: currentUser?.role ?? 'org_admin',
            organizationId: orgId,
            action: 'REGISTER_ORGANIZATION',
            entityType: 'organization',
            entityId: orgId,
            details: `Submitted registration for ${org.name} (pending Super Admin review).`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
      return { ok: true, data: org };
    },
    [currentUser, commitState]
  );

  const updateOrganization = useCallback(
    (orgId: string, updates: Partial<Organization>): ActionResult => {
      commitState((prev) => ({
        ...prev,
        organizations: prev.organizations.map((o) =>
          o.id === orgId ? { ...o, ...updates } : o
        ),
      }));
      return { ok: true };
    },
    [commitState]
  );

  const addBranch = useCallback(
    (payload: Omit<Branch, 'id'>): ActionResult<Branch> => {
      const branch: Branch = { ...payload, id: generateId('br') };
      commitState((prev) => ({ ...prev, branches: [...prev.branches, branch] }));
      return { ok: true, data: branch };
    },
    [commitState]
  );

  const toggleBranchActive = useCallback(
    (branchId: string) => {
      commitState((prev) => ({
        ...prev,
        branches: prev.branches.map((b) =>
          b.id === branchId ? { ...b, isActive: !b.isActive } : b
        ),
      }));
    },
    [commitState]
  );

  const addDepartment = useCallback(
    (payload: Omit<Department, 'id'>): ActionResult<Department> => {
      const dept: Department = { ...payload, id: generateId('dept') };
      commitState((prev) => ({ ...prev, departments: [...prev.departments, dept] }));
      return { ok: true, data: dept };
    },
    [commitState]
  );

  const addServiceAndQueue = useCallback(
    (payload: Omit<ServiceItem, 'id'>): ActionResult<{ service: ServiceItem; queue: QueueItem }> => {
      const service: ServiceItem = { ...payload, id: generateId('srv') };
      const queue: QueueItem = {
        id: generateId('q'),
        organizationId: payload.organizationId,
        branchId: payload.branchId,
        departmentId: payload.departmentId,
        serviceId: service.id,
        operatingDate: new Date().toISOString().slice(0, 10),
        status: 'open',
        openTime: '08:00',
        closeTime: '19:00',
        dailyLimit: payload.dailyLimit,
        lastSequenceNumber: 0,
        avgServiceSeconds: payload.avgDurationMinutes * 60,
        notifyAheadThresholds: [5, 2],
        qrJoinCode: `QL-${payload.prefix.toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      commitState((prev) => ({
        ...prev,
        services: [...prev.services, service],
        queues: [...prev.queues, queue],
      }));
      return { ok: true, data: { service, queue } };
    },
    [commitState]
  );

  const toggleServiceActive = useCallback(
    (serviceId: string) => {
      commitState((prev) => ({
        ...prev,
        services: prev.services.map((s) =>
          s.id === serviceId ? { ...s, isActive: !s.isActive } : s
        ),
      }));
    },
    [commitState]
  );

  const addCounter = useCallback(
    (payload: Omit<Counter, 'id'>): ActionResult<Counter> => {
      const counter: Counter = { ...payload, id: generateId('cnt') };
      commitState((prev) => ({ ...prev, counters: [...prev.counters, counter] }));
      return { ok: true, data: counter };
    },
    [commitState]
  );

  const toggleCounterActive = useCallback(
    (counterId: string) => {
      commitState((prev) => ({
        ...prev,
        counters: prev.counters.map((c) =>
          c.id === counterId ? { ...c, isActive: !c.isActive } : c
        ),
      }));
    },
    [commitState]
  );

  const addStaffMember = useCallback(
    (payload: {
      organizationId: string;
      staffName: string;
      staffEmail: string;
      branchId: string;
      departmentId: string;
      counterId?: string;
    }): ActionResult<StaffAssignment> => {
      const profileId = generateId('prof');
      const now = new Date().toISOString();
      const newProfile: Profile = {
        id: profileId,
        email: payload.staffEmail.trim().toLowerCase(),
        fullName: payload.staffName.trim(),
        phone: '+91 98200 44556',
        role: 'staff',
        isSuspended: false,
        browserNotificationsEnabled: false,
        organizationId: payload.organizationId,
        createdAt: now,
      };
      const assignment: StaffAssignment = {
        id: generateId('sa'),
        organizationId: payload.organizationId,
        profileId,
        staffName: payload.staffName.trim(),
        staffEmail: payload.staffEmail.trim().toLowerCase(),
        branchId: payload.branchId,
        departmentId: payload.departmentId,
        counterId: payload.counterId,
        isActive: true,
      };
      commitState((prev) => ({
        ...prev,
        profiles: [newProfile, ...prev.profiles],
        staffAssignments: [assignment, ...prev.staffAssignments],
      }));
      return { ok: true, data: assignment };
    },
    [commitState]
  );

  const toggleStaffActive = useCallback(
    (assignmentId: string) => {
      commitState((prev) => ({
        ...prev,
        staffAssignments: prev.staffAssignments.map((sa) =>
          sa.id === assignmentId ? { ...sa, isActive: !sa.isActive } : sa
        ),
      }));
    },
    [commitState]
  );

  const updateQueueSettings = useCallback(
    (
      queueId: string,
      updates: Partial<Pick<QueueItem, 'dailyLimit' | 'openTime' | 'closeTime' | 'notifyAheadThresholds' | 'status'>>
    ) => {
      commitState((prev) => ({
        ...prev,
        queues: prev.queues.map((q) => (q.id === queueId ? { ...q, ...updates } : q)),
      }));
    },
    [commitState]
  );

  // Super Admin actions
  const setOrganizationApproval = useCallback(
    (orgId: string, status: ApprovalStatus) => {
      const org = state.organizations.find((o) => o.id === orgId);
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        organizations: prev.organizations.map((o) =>
          o.id === orgId ? { ...o, approvalStatus: status } : o
        ),
        auditLogs: [
          {
            id: generateId('aud'),
            actorName: currentUser?.fullName ?? 'Super Admin',
            actorEmail: currentUser?.email ?? 'admin@queueless.app',
            actorRole: 'super_admin',
            organizationId: orgId,
            action: `ORG_${status.toUpperCase()}`,
            entityType: 'organization',
            entityId: orgId,
            details: `Changed ${org?.name ?? orgId} approval status to ${status}.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [state.organizations, currentUser, commitState]
  );

  const toggleUserSuspended = useCallback(
    (profileId: string) => {
      const target = state.profiles.find((p) => p.id === profileId);
      const now = new Date().toISOString();
      commitState((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === profileId ? { ...p, isSuspended: !p.isSuspended } : p
        ),
        auditLogs: [
          {
            id: generateId('aud'),
            actorName: currentUser?.fullName ?? 'Super Admin',
            actorEmail: currentUser?.email ?? 'admin@queueless.app',
            actorRole: 'super_admin',
            action: target?.isSuspended ? 'RESTORE_USER' : 'SUSPEND_USER',
            entityType: 'profile',
            entityId: profileId,
            details: `${target?.isSuspended ? 'Restored' : 'Suspended'} account ${target?.email ?? profileId}.`,
            createdAt: now,
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [state.profiles, currentUser, commitState]
  );

  const updateFeedbackStatus = useCallback(
    (feedbackId: string, status: FeedbackItem['status']) => {
      commitState((prev) => ({
        ...prev,
        feedback: prev.feedback.map((f) => (f.id === feedbackId ? { ...f, status } : f)),
      }));
    },
    [commitState]
  );

  const resetDemoData = useCallback(() => {
    commitState(() => INITIAL_QUEULESS_STATE);
  }, [commitState]);

  const value: QueueContextValue = {
    state,
    currentUser,
    loginAsRole,
    loginWithCredentials,
    registerAccount,
    logout,
    updateProfile,
    getQueueMetrics,
    getTokenPosition,
    verifyQrCode,
    joinQueue,
    cancelToken,
    markNotificationRead,
    markAllNotificationsRead,
    submitFeedback,
    callNextToken,
    recallToken,
    startServingToken,
    completeToken,
    skipOrMissToken,
    transferToken,
    setQueueStatus,
    registerOrganization,
    updateOrganization,
    addBranch,
    toggleBranchActive,
    addDepartment,
    addServiceAndQueue,
    toggleServiceActive,
    addCounter,
    toggleCounterActive,
    addStaffMember,
    toggleStaffActive,
    updateQueueSettings,
    setOrganizationApproval,
    toggleUserSuspended,
    updateFeedbackStatus,
    resetDemoData,
  };

  return <QueueContext.Provider value={value}>{children}</QueueContext.Provider>;
}

export function useQueue() {
  const ctx = useContext(QueueContext);
  if (!ctx) throw new Error('useQueue must be used inside QueueProvider');
  return ctx;
}
