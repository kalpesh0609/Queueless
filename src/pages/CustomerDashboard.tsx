import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bell,
  CheckCircle2,
  Clock,
  HelpCircle,
  History,
  LayoutDashboard,
  MessageSquare,
  Search,
  Star,
  Ticket,
  User,
  XCircle,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { QueueStatusLabel, TokenStatusLabel } from '../components/StatusText';
import { useQueue } from '../store/QueueContext';
import { CATEGORY_LABELS, type OrgCategory, type TokenItem } from '../types/queueless';
import { formatTimeShort } from '../utils/csv';

type CustomerTab = 'overview' | 'find' | 'tokens' | 'history' | 'notifications' | 'profile' | 'help';

export function CustomerDashboard() {
  const {
    state,
    currentUser,
    loginAsRole,
    getQueueMetrics,
    getTokenPosition,
    joinQueue,
    cancelToken,
    markNotificationRead,
    markAllNotificationsRead,
    submitFeedback,
    updateProfile,
  } = useQueue();
  const [searchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as CustomerTab) || 'overview';
  const initialCategory = (searchParams.get('category') as OrgCategory | 'all') || 'all';

  const [activeTab, setActiveTab] = useState<CustomerTab>(initialTab);
  const [categoryFilter, setCategoryFilter] = useState<OrgCategory | 'all'>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');

  // 7-step booking wizard state
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [selectedDeptId, setSelectedDeptId] = useState<string>('');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [selectedPriorityKey, setSelectedPriorityKey] = useState<string>('standard');
  const [bookingError, setBookingError] = useState<string>('');
  const [confirmedToken, setConfirmedToken] = useState<TokenItem | null>(null);

  // Feedback modal state
  const [feedbackToken, setFeedbackToken] = useState<TokenItem | null>(null);
  const [fbRating, setFbRating] = useState(5);
  const [fbCategory, setFbCategory] = useState<'service' | 'wait_time' | 'staff' | 'complaint'>('service');
  const [fbComment, setFbComment] = useState('');
  const [fbNotice, setFbNotice] = useState('');

  // Profile form state
  const [profileName, setProfileName] = useState(currentUser?.fullName ?? '');
  const [profilePhone, setProfilePhone] = useState(currentUser?.phone ?? '');
  const [profileAccess, setProfileAccess] = useState(currentUser?.accessibilityNeeds ?? '');
  const [profileSaved, setProfileSaved] = useState(false);

  // Ensure a customer profile is active if user navigated directly
  useEffect(() => {
    if (!currentUser) {
      loginAsRole('customer');
    }
  }, [currentUser, loginAsRole]);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.fullName);
      setProfilePhone(currentUser.phone);
      setProfileAccess(currentUser.accessibilityNeeds ?? '');
    }
  }, [currentUser]);

  const approvedOrgs = useMemo(
    () => state.organizations.filter((o) => o.approvalStatus === 'approved'),
    [state.organizations]
  );

  const filteredOrgs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return approvedOrgs.filter((org) => {
      if (categoryFilter !== 'all' && org.category !== categoryFilter) return false;
      if (!q) return true;
      const orgBranches = state.branches.filter((b) => b.organizationId === org.id);
      return (
        org.name.toLowerCase().includes(q) ||
        org.description.toLowerCase().includes(q) ||
        org.address.toLowerCase().includes(q) ||
        orgBranches.some((b) => b.city.toLowerCase().includes(q) || b.name.toLowerCase().includes(q))
      );
    });
  }, [approvedOrgs, categoryFilter, searchQuery, state.branches]);

  const myTokens = useMemo(() => {
    if (!currentUser) return [];
    return state.tokens
      .filter((t) => t.customerId === currentUser.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [state.tokens, currentUser]);

  const activeTokens = useMemo(
    () => myTokens.filter((t) => ['waiting', 'notified', 'called', 'serving'].includes(t.status)),
    [myTokens]
  );

  const historyTokens = useMemo(
    () => myTokens.filter((t) => ['completed', 'cancelled', 'missed', 'skipped', 'transferred'].includes(t.status)),
    [myTokens]
  );

  const completedCount = useMemo(
    () => myTokens.filter((t) => t.status === 'completed').length,
    [myTokens]
  );

  const upcomingTurns = useMemo(
    () =>
      activeTokens.filter((t) => {
        const pos = getTokenPosition(t.id);
        return t.status === 'called' || pos.peopleAhead <= 2;
      }).length,
    [activeTokens, getTokenPosition]
  );

  const myNotifications = useMemo(() => {
    if (!currentUser) return [];
    return state.notifications.filter((n) => n.profileId === currentUser.id);
  }, [state.notifications, currentUser]);

  const unreadCount = useMemo(
    () => myNotifications.filter((n) => !n.isRead).length,
    [myNotifications]
  );

  // Wizard selections
  const selectedOrg = approvedOrgs.find((o) => o.id === selectedOrgId);
  const orgBranches = useMemo(
    () => state.branches.filter((b) => b.organizationId === selectedOrgId && b.isActive),
    [state.branches, selectedOrgId]
  );
  const branchDepartments = useMemo(
    () => state.departments.filter((d) => d.branchId === selectedBranchId && d.isActive),
    [state.departments, selectedBranchId]
  );
  const deptServices = useMemo(
    () => state.services.filter((s) => s.departmentId === selectedDeptId && s.isActive),
    [state.services, selectedDeptId]
  );
  const selectedQueue = useMemo(
    () => state.queues.find((q) => q.serviceId === selectedServiceId),
    [state.queues, selectedServiceId]
  );
  const selectedQueueMetrics = selectedQueue ? getQueueMetrics(selectedQueue.id) : null;

  const handleSelectOrg = (orgId: string) => {
    setSelectedOrgId(orgId);
    setBookingError('');
    setConfirmedToken(null);
    const branches = state.branches.filter((b) => b.organizationId === orgId && b.isActive);
    const firstBranch = branches[0]?.id ?? '';
    setSelectedBranchId(firstBranch);
    const depts = state.departments.filter((d) => d.branchId === firstBranch && d.isActive);
    const firstDept = depts[0]?.id ?? '';
    setSelectedDeptId(firstDept);
    const srvs = state.services.filter((s) => s.departmentId === firstDept && s.isActive);
    setSelectedServiceId(srvs[0]?.id ?? '');
    setSelectedPriorityKey('standard');
  };

  const handleConfirmBooking = () => {
    if (!selectedQueue || !selectedOrg) return;
    setBookingError('');
    const pCat = selectedOrg.priorityCategories.find((p) => p.key === selectedPriorityKey);
    const res = joinQueue({
      queueId: selectedQueue.id,
      priorityCategory: pCat?.key ?? 'standard',
      priorityLevel: pCat?.level ?? 0,
    });
    if (!res.ok || !res.data) {
      setBookingError(res.error ?? 'Could not join queue.');
      return;
    }
    setConfirmedToken(res.data);
  };

  const handleEnableBrowserAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      updateProfile({ browserNotificationsEnabled: true });
    }
  };

  const handleSubmitFeedback = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackToken) return;
    const res = submitFeedback({
      organizationId: feedbackToken.organizationId,
      branchId: feedbackToken.branchId,
      tokenId: feedbackToken.id,
      rating: fbRating,
      category: fbCategory,
      comment: fbComment,
    });
    if (res.ok) {
      setFbNotice('Thank you! Your feedback has been recorded.');
      setFeedbackToken(null);
      setFbComment('');
      setFbRating(5);
    }
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'find', label: 'Find Services', icon: <Search className="h-4 w-4" /> },
    {
      id: 'tokens',
      label: 'My Active Tokens',
      icon: <Ticket className="h-4 w-4" />,
      badgeCount: activeTokens.length,
    },
    { id: 'history', label: 'Token History', icon: <History className="h-4 w-4" /> },
    {
      id: 'notifications',
      label: 'Notifications',
      icon: <Bell className="h-4 w-4" />,
      badgeCount: unreadCount,
    },
    { id: 'profile', label: 'My Profile', icon: <User className="h-4 w-4" /> },
    { id: 'help', label: 'Help & Support', icon: <HelpCircle className="h-4 w-4" /> },
  ];

  const breadcrumbMap: Record<CustomerTab, string> = {
    overview: 'Overview',
    find: 'Find Services & Join Queue',
    tokens: 'My Active Tokens',
    history: 'Token History',
    notifications: 'Notifications',
    profile: 'My Profile',
    help: 'Help & Support',
  };

  return (
    <DashboardShell
      roleLabel="Customer Portal"
      breadcrumb={breadcrumbMap[activeTab]}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as CustomerTab)}
      headerAction={
        <button
          type="button"
          onClick={() => setActiveTab('find')}
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
        >
          Join a Queue
        </button>
      }
    >
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Welcome back, {currentUser?.fullName.split(' ')[0] ?? 'Visitor'}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Track your live queue position, estimated wait time, and upcoming turns in one place.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Active Tokens', value: activeTokens.length, sub: 'Currently in queue' },
              { label: 'Completed Tokens', value: completedCount, sub: 'Services finished' },
              { label: 'Total Visits', value: myTokens.length, sub: 'All-time tokens' },
              { label: 'Upcoming Turns', value: upcomingTurns, sub: '2 or fewer ahead' },
            ].map((stat) => (
              <div key={stat.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-2">
                  {stat.value}
                </p>
                <p className="text-xs text-slate-500 mt-1">{stat.sub}</p>
              </div>
            ))}
          </div>

          {/* Active Token Spotlight */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <h2 className="font-display text-lg font-bold text-slate-950">Live Active Tokens</h2>
              <button
                type="button"
                onClick={() => setActiveTab('tokens')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Open QR Passes
              </button>
            </div>

            {activeTokens.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-900">No active queue tokens right now</p>
                <p className="text-xs text-slate-500 mt-1">
                  Browse verified service centres to receive a digital token and skip the physical line.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('find')}
                  className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                >
                  Find Service Centres
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {activeTokens.map((tok) => {
                  const org = state.organizations.find((o) => o.id === tok.organizationId);
                  const branch = state.branches.find((b) => b.id === tok.branchId);
                  const service = state.services.find((s) => s.id === tok.serviceId);
                  const pos = getTokenPosition(tok.id);
                  return (
                    <div
                      key={tok.id}
                      className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{org?.name}</span>
                          <span>·</span>
                          <span>{branch?.name}</span>
                          <span>·</span>
                          <TokenStatusLabel status={tok.status} />
                        </div>
                        <p className="font-display text-base font-bold text-slate-950 mt-1">
                          {service?.name}
                        </p>
                        <p className="text-xs text-slate-500 mt-1">
                          Now serving <span className="font-mono font-semibold text-slate-900">{pos.currentlyServingNumber}</span>
                          {' · '}
                          {pos.peopleAhead} eligible ahead
                          {pos.counterName ? ` · Assigned to ${pos.counterName}` : ''}
                        </p>
                      </div>

                      <div className="flex items-center gap-6 shrink-0">
                        <div className="text-right">
                          <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums">
                            {tok.tokenNumber}
                          </p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums">
                            {pos.estimatedWaitMinutes === 0
                              ? 'Proceed now'
                              : `Est. ~${pos.estimatedWaitMinutes} min`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('tokens')}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                        >
                          View Pass
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* FIND SERVICES + 7-STEP BOOKING WIZARD */}
      {activeTab === 'find' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Find Service Centres &amp; Join a Queue
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Select an organisation, branch, department, and service to inspect live wait times and
              generate your digital token.
            </p>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col lg:flex-row gap-4 lg:items-center justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search hospitals, banks, cities, or services..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto">
              {(
                [
                  ['all', 'All'],
                  ['hospital', 'Hospitals'],
                  ['bank', 'Banks'],
                  ['college', 'Colleges'],
                  ['government', 'Government'],
                  ['other', 'Other'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCategoryFilter(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === key
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Step 1: Organisation Directory */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
              {filteredOrgs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No verified organisations match your search.
                </div>
              ) : (
                filteredOrgs.map((org) => {
                  const orgQueues = state.queues.filter((q) => q.organizationId === org.id);
                  const openCount = orgQueues.filter((q) => q.status === 'open').length;
                  const active = selectedOrgId === org.id;
                  return (
                    <button
                      key={org.id}
                      type="button"
                      onClick={() => handleSelectOrg(org.id)}
                      className={`w-full text-left p-5 transition-colors ${
                        active ? 'bg-blue-50/60' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span>{CATEGORY_LABELS[org.category]}</span>
                        <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                          {openCount} open {openCount === 1 ? 'queue' : 'queues'}
                        </span>
                      </div>
                      <p className="font-display text-base font-bold text-slate-950 mt-1">
                        {org.name}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2">{org.description}</p>
                      <p className="text-xs text-slate-500 mt-2">
                        {org.address} · {org.operatingHours}
                      </p>
                    </button>
                  );
                })
              )}
            </div>

            {/* Steps 2–7: Branch -> Department -> Service -> Review -> Confirm -> Token */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-6">
              {confirmedToken ? (
                <div>
                  <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
                    <CheckCircle2 className="h-5 w-5" />
                    <span>Digital Token Confirmed</span>
                  </div>
                  <div className="mt-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 py-5 border-y border-slate-200">
                    <div>
                      <p className="text-xs text-slate-500">Your Token Number</p>
                      <p className="font-mono text-4xl font-bold text-blue-700 tabular-nums mt-1">
                        {confirmedToken.tokenNumber}
                      </p>
                      <p className="text-xs text-slate-600 mt-2">
                        Verification Ref:{' '}
                        <span className="font-mono font-medium text-slate-900">
                          {confirmedToken.verificationCode}
                        </span>
                      </p>
                    </div>
                    <div className="p-2 bg-white border border-slate-200 rounded-lg shrink-0">
                      <QRCodeSVG
                        value={`QUEULESS:${confirmedToken.verificationCode}`}
                        size={112}
                        level="M"
                      />
                    </div>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab('tokens')}
                      className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
                    >
                      Track Live Position
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmedToken(null)}
                      className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Book Another Service
                    </button>
                  </div>
                </div>
              ) : !selectedOrg ? (
                <div className="py-12 text-center">
                  <p className="font-display text-base font-semibold text-slate-900">
                    Step 1. Choose an Organisation
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Select any verified hospital, bank, college, or civic centre from the list to
                    configure branch, department, and service booking.
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div>
                    <p className="text-xs text-blue-700 font-medium">Token Booking</p>
                    <h2 className="font-display text-lg font-bold text-slate-950 mt-0.5">
                      {selectedOrg.name}
                    </h2>
                  </div>

                  {/* Step 2: Branch */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Step 2. Select Branch
                    </label>
                    <select
                      value={selectedBranchId}
                      onChange={(e) => {
                        const bId = e.target.value;
                        setSelectedBranchId(bId);
                        const depts = state.departments.filter((d) => d.branchId === bId && d.isActive);
                        const firstDept = depts[0]?.id ?? '';
                        setSelectedDeptId(firstDept);
                        const srvs = state.services.filter((s) => s.departmentId === firstDept && s.isActive);
                        setSelectedServiceId(srvs[0]?.id ?? '');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {orgBranches.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name} — {b.city} ({b.openTime}–{b.closeTime})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Step 3: Department */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Step 3. Select Department
                    </label>
                    <select
                      value={selectedDeptId}
                      onChange={(e) => {
                        const dId = e.target.value;
                        setSelectedDeptId(dId);
                        const srvs = state.services.filter((s) => s.departmentId === dId && s.isActive);
                        setSelectedServiceId(srvs[0]?.id ?? '');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {branchDepartments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name} ({d.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Step 4: Service */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Step 4. Select Service
                    </label>
                    <select
                      value={selectedServiceId}
                      onChange={(e) => setSelectedServiceId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {deptServices.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} (Prefix {s.prefix} · ~{s.avgDurationMinutes} min/turn)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Priority / Accessibility Category */}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1.5">
                      Priority &amp; Accessibility Category
                    </label>
                    <select
                      value={selectedPriorityKey}
                      onChange={(e) => setSelectedPriorityKey(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      {selectedOrg.priorityCategories
                        .filter((p) => p.enabled)
                        .map((p) => (
                          <option key={p.key} value={p.key}>
                            {p.label}
                          </option>
                        ))}
                    </select>
                  </div>

                  {/* Step 5: Queue Availability Summary */}
                  {selectedQueueMetrics && (
                    <div className="pt-4 border-t border-slate-200 space-y-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-700">Step 5. Live Queue Status</span>
                        <QueueStatusLabel status={selectedQueueMetrics.queue.status} />
                      </div>
                      <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-200">
                        <div>
                          <p className="text-xs text-slate-500">Now Serving</p>
                          <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                            {selectedQueueMetrics.currentlyServing?.tokenNumber ?? 'Ready'}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Est. Wait</p>
                          <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                            ~{selectedQueueMetrics.estimatedWaitMinutes} min
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-slate-500">Capacity Left</p>
                          <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                            {selectedQueueMetrics.remainingCapacity} / {selectedQueueMetrics.queue.dailyLimit}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        <span>
                          {selectedQueueMetrics.waitingTokens.length} eligible waiting across{' '}
                          {selectedQueueMetrics.activeCountersCount} active counter(s). Estimate
                          updates automatically.
                        </span>
                      </p>

                      {bookingError && (
                        <p className="text-xs font-medium text-rose-700">{bookingError}</p>
                      )}

                      <button
                        type="button"
                        onClick={handleConfirmBooking}
                        disabled={selectedQueueMetrics.queue.status !== 'open'}
                        className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:bg-slate-300 disabled:cursor-not-allowed transition-colors"
                      >
                        Confirm &amp; Generate Digital Token
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MY ACTIVE TOKENS (DIGITAL PASS + QR CODE) */}
      {activeTab === 'tokens' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">My Active Tokens</h1>
            <p className="text-sm text-slate-600 mt-1">
              Live queue tracking updates automatically whenever counters call, serve, skip, or
              complete turns.
            </p>
          </div>

          {activeTokens.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
              <p className="text-sm font-semibold text-slate-900">You have no active tokens</p>
              <p className="text-xs text-slate-500 mt-1">
                Book a service centre to receive your digital token and QR verification pass.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('find')}
                className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Find Services
              </button>
            </div>
          ) : (
            <div className="grid lg:grid-cols-2 gap-6">
              {activeTokens.map((tok) => {
                const org = state.organizations.find((o) => o.id === tok.organizationId);
                const branch = state.branches.find((b) => b.id === tok.branchId);
                const dept = state.departments.find((d) => d.id === tok.departmentId);
                const service = state.services.find((s) => s.id === tok.serviceId);
                const pos = getTokenPosition(tok.id);
                const canCancel = ['waiting', 'notified', 'called'].includes(tok.status);

                return (
                  <div
                    key={tok.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-6"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span>{org?.name}</span>
                          <span>·</span>
                          <TokenStatusLabel status={tok.status} />
                        </div>
                        <h2 className="font-display text-xl font-bold text-slate-950 mt-1">
                          {service?.name}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {branch?.name} · {dept?.name}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs text-slate-500">Token</p>
                        <p className="font-mono text-3xl font-bold text-blue-700 tabular-nums">
                          {tok.tokenNumber}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200">
                      <div>
                        <p className="text-xs text-slate-500">Now Serving</p>
                        <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                          {pos.currentlyServingNumber}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">People Ahead</p>
                        <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                          {pos.peopleAhead}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-slate-500">Est. Wait</p>
                        <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                          {pos.estimatedWaitMinutes === 0 ? 'Now' : `~${pos.estimatedWaitMinutes}m`}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="space-y-1 text-xs text-slate-600">
                        <p>
                          Counter:{' '}
                          <span className="font-medium text-slate-900">
                            {pos.counterName ?? 'Assigned when called'}
                          </span>
                        </p>
                        <p>
                          Booked:{' '}
                          <span className="font-mono tabular-nums text-slate-900">
                            {tok.createdAt.slice(0, 10)} · {formatTimeShort(tok.createdAt)}
                          </span>
                        </p>
                        <p>
                          Verification Ref:{' '}
                          <span className="font-mono text-slate-900">{tok.verificationCode}</span>
                        </p>
                      </div>

                      <div className="p-2 border border-slate-200 rounded-lg bg-white shrink-0">
                        <QRCodeSVG value={`QUEULESS:${tok.verificationCode}`} size={92} level="M" />
                      </div>
                    </div>

                    {canCancel && (
                      <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                        <p className="text-xs text-slate-500">
                          Need to leave? Release your spot for other visitors.
                        </p>
                        <button
                          type="button"
                          onClick={() => cancelToken(tok.id)}
                          className="px-3.5 py-2 text-xs font-semibold text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel Token
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TOKEN HISTORY & FEEDBACK */}
      {activeTab === 'history' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">Token History</h1>
            <p className="text-sm text-slate-600 mt-1">
              Review completed, cancelled, or transferred tokens and submit service feedback.
            </p>
          </div>

          {fbNotice && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
              {fbNotice}
            </div>
          )}

          {feedbackToken && (
            <form
              onSubmit={handleSubmitFeedback}
              className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-950">
                  Submit Feedback for Token {feedbackToken.tokenNumber}
                </h2>
                <button
                  type="button"
                  onClick={() => setFeedbackToken(null)}
                  className="text-xs text-slate-500 hover:text-slate-900"
                >
                  Close
                </button>
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Rating (1–5)
                  </label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setFbRating(n)}
                        className={`p-2 rounded-lg border ${
                          fbRating >= n
                            ? 'border-amber-400 bg-amber-50 text-amber-600'
                            : 'border-slate-200 text-slate-400'
                        }`}
                        aria-label={`${n} stars`}
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Feedback Type
                  </label>
                  <select
                    value={fbCategory}
                    onChange={(e) =>
                      setFbCategory(e.target.value as 'service' | 'wait_time' | 'staff' | 'complaint')
                    }
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="service">Overall Service</option>
                    <option value="wait_time">Wait Time Accuracy</option>
                    <option value="staff">Counter Staff</option>
                    <option value="complaint">File a Complaint</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">Comments</label>
                <textarea
                  rows={3}
                  required
                  value={fbComment}
                  onChange={(e) => setFbComment(e.target.value)}
                  placeholder="Share your experience with wait times and counter service..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Submit Feedback
              </button>
            </form>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs text-slate-500 bg-slate-50">
                <tr>
                  <th className="py-3 px-4 font-medium">Token</th>
                  <th className="py-3 px-4 font-medium">Organisation &amp; Service</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {historyTokens.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500 text-sm">
                      No past token history yet.
                    </td>
                  </tr>
                ) : (
                  historyTokens.map((tok) => {
                    const org = state.organizations.find((o) => o.id === tok.organizationId);
                    const service = state.services.find((s) => s.id === tok.serviceId);
                    return (
                      <tr key={tok.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono font-semibold text-slate-950 tabular-nums">
                          {tok.tokenNumber}
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{service?.name}</p>
                          <p className="text-xs text-slate-500">{org?.name}</p>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {tok.createdAt.slice(0, 10)} · {formatTimeShort(tok.createdAt)}
                        </td>
                        <td className="py-3.5 px-4">
                          <TokenStatusLabel status={tok.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setFeedbackToken(tok);
                              setFbNotice('');
                            }}
                            className="text-xs font-semibold text-blue-700 hover:text-blue-800 inline-flex items-center gap-1"
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            Feedback
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-950">Notifications</h1>
              <p className="text-sm text-slate-600 mt-1">
                Real-time turn alerts when tokens are generated, approaching (5 &amp; 2 ahead), or
                called to a counter.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleEnableBrowserAlerts}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
              >
                {currentUser?.browserNotificationsEnabled
                  ? 'Browser Alerts Active'
                  : 'Enable Browser Alerts'}
              </button>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="px-3.5 py-2 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap"
              >
                Mark All Read
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {myNotifications.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No notifications yet.</div>
            ) : (
              myNotifications.map((n) => (
                <div
                  key={n.id}
                  className={`p-5 flex items-start justify-between gap-4 ${
                    n.isRead ? 'bg-white' : 'bg-blue-50/40'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono tabular-nums">{formatTimeShort(n.createdAt)}</span>
                      {!n.isRead && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-blue-700">Unread</span>
                        </>
                      )}
                    </div>
                    <p className="font-display text-sm font-bold text-slate-950 mt-1">{n.title}</p>
                    <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                  </div>
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-950 whitespace-nowrap"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MY PROFILE */}
      {activeTab === 'profile' && (
        <div className="max-w-xl space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">My Profile</h1>
            <p className="text-sm text-slate-600 mt-1">
              Keep your contact details and accessibility preferences updated for faster check-ins.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateProfile({
                fullName: profileName,
                phone: profilePhone,
                accessibilityNeeds: profileAccess,
              });
              setProfileSaved(true);
              setTimeout(() => setProfileSaved(false), 3000);
            }}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email ?? ''}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 bg-slate-50 text-slate-500 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Phone Number
              </label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Accessibility &amp; Assistance Note
              </label>
              <input
                type="text"
                value={profileAccess}
                onChange={(e) => setProfileAccess(e.target.value)}
                placeholder="e.g., Wheelchair access, Senior Citizen priority"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-center gap-4 pt-2">
              <button
                type="submit"
                className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
              >
                Save Changes
              </button>
              {profileSaved && (
                <span className="text-xs font-medium text-emerald-700">Profile updated.</span>
              )}
            </div>
          </form>
        </div>
      )}

      {/* HELP & SUPPORT */}
      {activeTab === 'help' && (
        <div className="max-w-2xl space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">Help &amp; Support</h1>
            <p className="text-sm text-slate-600 mt-1">
              Quick answers on digital tokens, missed-turn policies, and QR counter verification.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {[
              {
                title: 'What happens if I miss my turn?',
                body: 'If you are not at the counter when called, staff may recall your token once before marking it Skipped or Missed depending on the organisation policy. Speak with the branch desk if you need re-entry.',
              },
              {
                title: 'Why did my estimated wait time change?',
                body: 'Waiting times recalculate live whenever counters open/close, visitors cancel, or actual service durations speed up or slow down. Estimates are practical projections, not fixed appointments.',
              },
              {
                title: 'How does QR verification protect my turn?',
                body: 'Each digital token generates a random verification code embedded in your QR pass. Only authorised counter staff can verify and advance your token to Serving or Completed.',
              },
            ].map((item) => (
              <div key={item.title} className="p-6">
                <h2 className="font-display text-base font-bold text-slate-950">{item.title}</h2>
                <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
