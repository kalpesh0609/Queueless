export type UserRole = 'customer' | 'staff' | 'org_admin' | 'super_admin';

export type OrgCategory = 'hospital' | 'bank' | 'college' | 'government' | 'other';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export type QueueStatus = 'open' | 'paused' | 'closed';

export type TokenStatus =
  | 'waiting'
  | 'notified'
  | 'called'
  | 'serving'
  | 'completed'
  | 'cancelled'
  | 'missed'
  | 'skipped'
  | 'transferred';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: UserRole;
  isSuspended: boolean;
  accessibilityNeeds?: string;
  browserNotificationsEnabled: boolean;
  organizationId?: string;
  createdAt: string;
}

export interface PriorityCategory {
  key: string;
  label: string;
  level: number;
  enabled: boolean;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  category: OrgCategory;
  description: string;
  address: string;
  phone: string;
  email: string;
  operatingHours: string;
  approvalStatus: ApprovalStatus;
  guestJoinEnabled: boolean;
  priorityCategories: PriorityCategory[];
  notifyThresholds: number[];
  missedTokenPolicy: 'skip_after_recall' | 'mark_missed_immediate';
  createdAt: string;
}

export interface Branch {
  id: string;
  organizationId: string;
  name: string;
  code: string;
  address: string;
  city: string;
  phone: string;
  openTime: string;
  closeTime: string;
  isActive: boolean;
}

export interface Department {
  id: string;
  organizationId: string;
  branchId: string;
  name: string;
  code: string;
  description: string;
  isActive: boolean;
}

export interface ServiceItem {
  id: string;
  organizationId: string;
  branchId: string;
  departmentId: string;
  name: string;
  prefix: string;
  description: string;
  avgDurationMinutes: number;
  dailyLimit: number;
  isActive: boolean;
  allowGuestJoin: boolean;
  emergencyPriorityEnabled: boolean;
}

export interface Counter {
  id: string;
  organizationId: string;
  branchId: string;
  departmentId: string;
  name: string;
  counterNumber: string;
  isActive: boolean;
  currentStaffId?: string;
}

export interface StaffAssignment {
  id: string;
  organizationId: string;
  profileId: string;
  staffName: string;
  staffEmail: string;
  branchId: string;
  departmentId: string;
  counterId?: string;
  isActive: boolean;
}

export interface QueueItem {
  id: string;
  organizationId: string;
  branchId: string;
  departmentId: string;
  serviceId: string;
  operatingDate: string;
  status: QueueStatus;
  openTime: string;
  closeTime: string;
  dailyLimit: number;
  lastSequenceNumber: number;
  currentTokenId?: string;
  avgServiceSeconds: number;
  notifyAheadThresholds: number[];
  qrJoinCode: string;
}

export interface TokenItem {
  id: string;
  queueId: string;
  organizationId: string;
  branchId: string;
  departmentId: string;
  serviceId: string;
  customerId?: string;
  customerName: string;
  customerPhone?: string;
  tokenNumber: string;
  sequenceNumber: number;
  verificationCode: string;
  status: TokenStatus;
  priorityLevel: number;
  priorityCategory: string;
  counterId?: string;
  servedByStaffId?: string;
  transferredFromQueueId?: string;
  calledAt?: string;
  servingStartedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface QueueEvent {
  id: string;
  queueId: string;
  tokenId?: string;
  actorName: string;
  eventType: string;
  fromStatus?: string;
  toStatus?: string;
  details: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  profileId: string;
  tokenId?: string;
  queueId?: string;
  type:
    | 'token_generated'
    | 'approaching'
    | 'called'
    | 'missed'
    | 'cancelled'
    | 'completed'
    | 'system';
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface FeedbackItem {
  id: string;
  organizationId: string;
  branchId?: string;
  tokenId?: string;
  customerId: string;
  customerName: string;
  rating: number;
  category: 'service' | 'wait_time' | 'staff' | 'complaint';
  comment: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorName: string;
  actorEmail: string;
  actorRole: UserRole;
  organizationId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  createdAt: string;
}

export interface QueuelessState {
  profiles: Profile[];
  organizations: Organization[];
  branches: Branch[];
  departments: Department[];
  services: ServiceItem[];
  counters: Counter[];
  staffAssignments: StaffAssignment[];
  queues: QueueItem[];
  tokens: TokenItem[];
  queueEvents: QueueEvent[];
  notifications: NotificationItem[];
  feedback: FeedbackItem[];
  auditLogs: AuditLog[];
}

export const VALID_STATUS_TRANSITIONS: Record<TokenStatus, TokenStatus[]> = {
  waiting: ['notified', 'called', 'cancelled', 'transferred'],
  notified: ['called', 'cancelled', 'transferred'],
  called: ['serving', 'missed', 'skipped', 'cancelled', 'transferred'],
  serving: ['completed', 'transferred'],
  missed: ['called', 'cancelled'],
  skipped: ['called', 'cancelled'],
  completed: [],
  cancelled: [],
  transferred: [],
};

export const CATEGORY_LABELS: Record<OrgCategory, string> = {
  hospital: 'Hospitals & Clinics',
  bank: 'Banks & Financial',
  college: 'Colleges & Universities',
  government: 'Government Offices',
  other: 'Other Services',
};
