import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Building2,
  Download,
  GitBranch,
  Layers,
  LayoutDashboard,
  ListChecks,
  Monitor,
  Plus,
  QrCode,
  Settings,
  Users,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { QueueStatusLabel } from '../components/StatusText';
import { useQueue } from '../store/QueueContext';
import type { OrgCategory, QueueItem } from '../types/queueless';
import { downloadCsv } from '../utils/csv';

type OrgTab =
  | 'overview'
  | 'profile'
  | 'branches'
  | 'departments'
  | 'services'
  | 'counters'
  | 'staff'
  | 'queues'
  | 'analytics';

export function OrgAdminDashboard() {
  const {
    state,
    currentUser,
    loginAsRole,
    getQueueMetrics,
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
  } = useQueue();

  const [activeTab, setActiveTab] = useState<OrgTab>('overview');
  const [qrModalQueue, setQrModalQueue] = useState<QueueItem | null>(null);
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    if (!currentUser) {
      loginAsRole('org_admin');
    }
  }, [currentUser, loginAsRole]);

  const orgId = currentUser?.organizationId ?? 'org-hospital-1';
  const org = state.organizations.find((o) => o.id === orgId) ?? state.organizations[0];

  const orgBranches = useMemo(
    () => state.branches.filter((b) => b.organizationId === org.id),
    [state.branches, org.id]
  );
  const orgDepartments = useMemo(
    () => state.departments.filter((d) => d.organizationId === org.id),
    [state.departments, org.id]
  );
  const orgServices = useMemo(
    () => state.services.filter((s) => s.organizationId === org.id),
    [state.services, org.id]
  );
  const orgCounters = useMemo(
    () => state.counters.filter((c) => c.organizationId === org.id),
    [state.counters, org.id]
  );
  const orgStaff = useMemo(
    () => state.staffAssignments.filter((sa) => sa.organizationId === org.id),
    [state.staffAssignments, org.id]
  );
  const orgQueues = useMemo(
    () => state.queues.filter((q) => q.organizationId === org.id),
    [state.queues, org.id]
  );
  const orgTokens = useMemo(
    () => state.tokens.filter((t) => t.organizationId === org.id),
    [state.tokens, org.id]
  );

  // Forms state
  const [profileForm, setProfileForm] = useState({
    name: org.name,
    category: org.category,
    address: org.address,
    phone: org.phone,
    email: org.email,
    operatingHours: org.operatingHours,
    guestJoinEnabled: org.guestJoinEnabled,
    thresholds: org.notifyThresholds.join(', '),
    missedTokenPolicy: org.missedTokenPolicy,
  });

  const [newBranch, setNewBranch] = useState({
    name: '',
    code: '',
    address: '',
    city: '',
    phone: '',
    openTime: '08:00',
    closeTime: '19:00',
  });

  const [newDept, setNewDept] = useState({
    branchId: orgBranches[0]?.id ?? '',
    name: '',
    code: '',
    description: '',
  });

  const [newService, setNewService] = useState({
    branchId: orgBranches[0]?.id ?? '',
    departmentId: orgDepartments[0]?.id ?? '',
    name: '',
    prefix: 'S',
    description: '',
    avgDurationMinutes: 6,
    dailyLimit: 120,
    allowGuestJoin: true,
    emergencyPriorityEnabled: false,
  });

  const [newCounter, setNewCounter] = useState({
    branchId: orgBranches[0]?.id ?? '',
    departmentId: orgDepartments[0]?.id ?? '',
    name: '',
    counterNumber: '',
  });

  const [newStaff, setNewStaff] = useState({
    staffName: '',
    staffEmail: '',
    branchId: orgBranches[0]?.id ?? '',
    departmentId: orgDepartments[0]?.id ?? '',
    counterId: orgCounters[0]?.id ?? '',
  });

  const completedCount = orgTokens.filter((t) => t.status === 'completed').length;
  const pendingCount = orgTokens.filter((t) =>
    ['waiting', 'notified', 'called', 'serving'].includes(t.status)
  ).length;
  const cancelledCount = orgTokens.filter((t) => t.status === 'cancelled').length;
  const missedCount = orgTokens.filter((t) => ['missed', 'skipped'].includes(t.status)).length;

  // Analytics derived data
  const filteredTokens = useMemo(
    () => (branchFilter === 'all' ? orgTokens : orgTokens.filter((t) => t.branchId === branchFilter)),
    [orgTokens, branchFilter]
  );

  const serviceChartData = useMemo(
    () =>
      orgServices.map((srv) => {
        const sTokens = filteredTokens.filter((t) => t.serviceId === srv.id);
        return {
          name: srv.name.length > 18 ? `${srv.name.slice(0, 18)}…` : srv.name,
          Completed: sTokens.filter((t) => t.status === 'completed').length,
          Active: sTokens.filter((t) => ['waiting', 'notified', 'called', 'serving'].includes(t.status)).length,
          Cancelled: sTokens.filter((t) => ['cancelled', 'missed', 'skipped'].includes(t.status)).length,
        };
      }),
    [orgServices, filteredTokens]
  );

  const peakHourData = useMemo(() => {
    const buckets: Record<string, number> = {
      '09:00': 2,
      '10:00': 5,
      '11:00': 8,
      '12:00': 4,
      '14:00': 6,
      '15:00': 7,
      '16:00': 3,
    };
    filteredTokens.forEach((t) => {
      const hr = `${String(new Date(t.createdAt).getHours()).padStart(2, '0')}:00`;
      buckets[hr] = (buckets[hr] ?? 0) + 1;
    });
    return Object.entries(buckets)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, tokens]) => ({ hour, tokens }));
  }, [filteredTokens]);

  const handleExportCsv = () => {
    const headers = [
      'Token Number',
      'Service',
      'Branch',
      'Customer',
      'Priority',
      'Status',
      'Booked At',
      'Completed At',
    ];
    const rows = filteredTokens.map((t) => [
      t.tokenNumber,
      state.services.find((s) => s.id === t.serviceId)?.name ?? '',
      state.branches.find((b) => b.id === t.branchId)?.name ?? '',
      t.customerName,
      t.priorityCategory,
      t.status,
      t.createdAt,
      t.completedAt ?? '',
    ]);
    downloadCsv(`${org.slug}-queue-report.csv`, headers, rows);
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'queues', label: 'Queues & QR', icon: <ListChecks className="h-4 w-4" />, badgeCount: orgQueues.filter((q) => q.status === 'open').length },
    { id: 'branches', label: 'Branches', icon: <GitBranch className="h-4 w-4" /> },
    { id: 'departments', label: 'Departments', icon: <Layers className="h-4 w-4" /> },
    { id: 'services', label: 'Services', icon: <Building2 className="h-4 w-4" /> },
    { id: 'counters', label: 'Counters', icon: <Monitor className="h-4 w-4" /> },
    { id: 'staff', label: 'Staff', icon: <Users className="h-4 w-4" /> },
    { id: 'analytics', label: 'Analytics & CSV', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'profile', label: 'Org Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  const flashNotice = (msg: string) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 3000);
  };

  return (
    <DashboardShell
      roleLabel="Organisation Admin"
      breadcrumb={org.name}
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as OrgTab)}
      headerAction={
        <button
          type="button"
          onClick={handleExportCsv}
          className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      }
    >
      {savedNotice && (
        <div className="mb-6 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900">
          {savedNotice}
        </div>
      )}

      {/* QR Code Modal for Branch Walk-in Join */}
      {qrModalQueue && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 max-w-sm w-full p-6 text-center">
            <h2 className="font-display text-lg font-bold text-slate-950">
              Walk-In Queue QR Code
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {state.services.find((s) => s.id === qrModalQueue.serviceId)?.name}
            </p>
            <div className="my-5 inline-block p-3 border border-slate-200 rounded-xl">
              <QRCodeSVG
                value={
                  typeof window !== 'undefined'
                    ? `${window.location.origin}/join/${qrModalQueue.qrJoinCode}`
                    : qrModalQueue.qrJoinCode
                }
                size={180}
              />
            </div>
            <p className="font-mono text-xs text-slate-700">{qrModalQueue.qrJoinCode}</p>
            <div className="mt-5 flex items-center justify-center gap-3">
              <Link
                to={`/join/${qrModalQueue.qrJoinCode}`}
                className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg"
              >
                Open Join Page
              </Link>
              <button
                type="button"
                onClick={() => setQrModalQueue(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">{org.name}</h1>
            <p className="text-sm text-slate-600 mt-1">
              {org.address} · {org.operatingHours}
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-7 gap-4">
            {[
              { label: 'Branches', value: orgBranches.length },
              { label: 'Departments', value: orgDepartments.length },
              { label: 'Staff', value: orgStaff.length },
              { label: 'Active Queues', value: orgQueues.filter((q) => q.status === 'open').length },
              { label: "Today's Tokens", value: orgTokens.length },
              { label: 'Completed', value: completedCount },
              { label: 'Pending', value: pendingCount },
            ].map((card) => (
              <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4">
                <p className="text-xs text-slate-500 truncate">{card.label}</p>
                <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          {/* Live Queues Summary Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-950">
                Active Organisation Queues
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('queues')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Manage All Queues
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-medium">Service</th>
                    <th className="py-3 px-4 font-medium">Branch</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Waiting</th>
                    <th className="py-3 px-4 font-medium text-right">Est. Wait</th>
                    <th className="py-3 px-4 font-medium text-right">Capacity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {orgQueues.map((q) => {
                    const m = getQueueMetrics(q.id);
                    return (
                      <tr key={q.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-medium text-slate-950">{m?.service?.name}</td>
                        <td className="py-3.5 px-4 text-slate-600">{m?.branch?.name}</td>
                        <td className="py-3.5 px-4">
                          <QueueStatusLabel status={q.status} />
                        </td>
                        <td className="py-3.5 px-4 font-mono text-right tabular-nums">
                          {m?.waitingTokens.length ?? 0}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-right tabular-nums">
                          ~{m?.estimatedWaitMinutes ?? 0}m
                        </td>
                        <td className="py-3.5 px-4 font-mono text-right tabular-nums">
                          {q.lastSequenceNumber}/{q.dailyLimit}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* QUEUE MANAGEMENT */}
      {activeTab === 'queues' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">Queue Management</h1>
            <p className="text-sm text-slate-600 mt-1">
              Open, pause, or close queues, adjust daily token limits, and generate walk-in QR posters.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgQueues.map((q) => {
              const m = getQueueMetrics(q.id);
              return (
                <div
                  key={q.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{m?.branch?.name}</span>
                      <span>·</span>
                      <span>{m?.department?.name}</span>
                      <span>·</span>
                      <QueueStatusLabel status={q.status} />
                    </div>
                    <p className="font-display text-base font-bold text-slate-950 mt-1">
                      {m?.service?.name}
                    </p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                      Hours {q.openTime}–{q.closeTime} · Issued {q.lastSequenceNumber}/{q.dailyLimit} ·{' '}
                      {m?.waitingTokens.length ?? 0} waiting
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                      <span>Limit:</span>
                      <input
                        type="number"
                        min={10}
                        max={1000}
                        value={q.dailyLimit}
                        onChange={(e) =>
                          updateQueueSettings(q.id, { dailyLimit: Number(e.target.value) || 100 })
                        }
                        className="w-20 px-2 py-1.5 font-mono text-xs border border-slate-300 rounded-md"
                      />
                    </label>

                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      {(['open', 'paused', 'closed'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => updateQueueSettings(q.id, { status: st })}
                          className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                            q.status === st
                              ? 'bg-white text-slate-950 shadow-sm'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setQrModalQueue(q)}
                      className="px-3 py-1.5 text-xs font-semibold text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Queue QR
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* BRANCHES */}
      {activeTab === 'branches' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgBranches.map((br) => {
              const brTokens = orgTokens.filter((t) => t.branchId === br.id).length;
              return (
                <div key={br.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono">{br.code}</span>
                      <span>·</span>
                      <span>{br.city}</span>
                      <span>·</span>
                      <span className={br.isActive ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {br.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-950 mt-1">{br.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {br.address} · {br.openTime}–{br.closeTime} · {brTokens} tokens today
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleBranchActive(br.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    {br.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBranch.name.trim()) return;
              addBranch({
                organizationId: org.id,
                ...newBranch,
                code: newBranch.code || `BR-${orgBranches.length + 1}`,
                isActive: true,
              });
              setNewBranch({
                name: '',
                code: '',
                address: '',
                city: '',
                phone: '',
                openTime: '08:00',
                closeTime: '19:00',
              });
              flashNotice('Branch added successfully.');
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-950 flex items-center gap-2">
              <Plus className="h-4 w-4 text-blue-700" /> Add Branch
            </h2>
            <input
              type="text"
              required
              placeholder="Branch Name"
              value={newBranch.name}
              onChange={(e) => setNewBranch((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Branch Code (e.g. SJ-NRT)"
                value={newBranch.code}
                onChange={(e) => setNewBranch((f) => ({ ...f, code: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                required
                placeholder="City"
                value={newBranch.city}
                onChange={(e) => setNewBranch((f) => ({ ...f, city: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <input
              type="text"
              required
              placeholder="Street Address"
              value={newBranch.address}
              onChange={(e) => setNewBranch((f) => ({ ...f, address: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Create Branch
            </button>
          </form>
        </div>
      )}

      {/* DEPARTMENTS */}
      {activeTab === 'departments' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgDepartments.map((dept) => {
              const br = orgBranches.find((b) => b.id === dept.branchId);
              const srvCount = orgServices.filter((s) => s.departmentId === dept.id).length;
              const cntCount = orgCounters.filter((c) => c.departmentId === dept.id).length;
              return (
                <div key={dept.id} className="p-5">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono">{dept.code}</span>
                    <span>·</span>
                    <span>{br?.name}</span>
                  </div>
                  <p className="font-display text-base font-bold text-slate-950 mt-1">{dept.name}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{dept.description}</p>
                  <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
                    {srvCount} services · {cntCount} counters
                  </p>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newDept.name.trim() || !newDept.branchId) return;
              addDepartment({
                organizationId: org.id,
                ...newDept,
                code: newDept.code || newDept.name.slice(0, 3).toUpperCase(),
                isActive: true,
              });
              setNewDept({ ...newDept, name: '', code: '', description: '' });
              flashNotice('Department created.');
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-950">Add Department</h2>
            <select
              value={newDept.branchId}
              onChange={(e) => setNewDept((f) => ({ ...f, branchId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Department Name (e.g., Pharmacy)"
              value={newDept.name}
              onChange={(e) => setNewDept((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              placeholder="Short Code (e.g., PHM)"
              value={newDept.code}
              onChange={(e) => setNewDept((f) => ({ ...f, code: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <textarea
              rows={2}
              placeholder="Description"
              value={newDept.description}
              onChange={(e) => setNewDept((f) => ({ ...f, description: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Create Department
            </button>
          </form>
        </div>
      )}

      {/* SERVICES */}
      {activeTab === 'services' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgServices.map((srv) => {
              const dept = orgDepartments.find((d) => d.id === srv.departmentId);
              return (
                <div key={srv.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-blue-700">Prefix {srv.prefix}</span>
                      <span>·</span>
                      <span>{dept?.name}</span>
                      <span>·</span>
                      <span className={srv.isActive ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {srv.isActive ? 'Available' : 'Paused'}
                      </span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-950 mt-1">{srv.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      Avg {srv.avgDurationMinutes} min · Daily Limit {srv.dailyLimit}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleServiceActive(srv.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                  >
                    {srv.isActive ? 'Disable' : 'Enable'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newService.name.trim() || !newService.departmentId) return;
              const dept = orgDepartments.find((d) => d.id === newService.departmentId);
              addServiceAndQueue({
                organizationId: org.id,
                branchId: dept?.branchId ?? orgBranches[0]?.id ?? '',
                departmentId: newService.departmentId,
                name: newService.name,
                prefix: newService.prefix.toUpperCase() || 'S',
                description: newService.description || 'Bookable digital queue service.',
                avgDurationMinutes: Number(newService.avgDurationMinutes) || 5,
                dailyLimit: Number(newService.dailyLimit) || 100,
                isActive: true,
                allowGuestJoin: newService.allowGuestJoin,
                emergencyPriorityEnabled: newService.emergencyPriorityEnabled,
              });
              setNewService({ ...newService, name: '', description: '' });
              flashNotice('Service and live daily queue created.');
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-950">
              Create Service &amp; Queue
            </h2>
            <select
              value={newService.departmentId}
              onChange={(e) => setNewService((f) => ({ ...f, departmentId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Service Name (e.g., Prescription Pickup)"
              value={newService.name}
              onChange={(e) => setNewService((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-600 mb-1">Prefix</label>
                <input
                  type="text"
                  maxLength={3}
                  value={newService.prefix}
                  onChange={(e) => setNewService((f) => ({ ...f, prefix: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Avg Min</label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={newService.avgDurationMinutes}
                  onChange={(e) =>
                    setNewService((f) => ({ ...f, avgDurationMinutes: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Daily Limit</label>
                <input
                  type="number"
                  min={5}
                  max={1000}
                  value={newService.dailyLimit}
                  onChange={(e) =>
                    setNewService((f) => ({ ...f, dailyLimit: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Create Service
            </button>
          </form>
        </div>
      )}

      {/* COUNTERS */}
      {activeTab === 'counters' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgCounters.map((cnt) => {
              const dept = orgDepartments.find((d) => d.id === cnt.departmentId);
              return (
                <div key={cnt.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-bold text-slate-900">{cnt.counterNumber}</span>
                      <span>·</span>
                      <span>{dept?.name}</span>
                      <span>·</span>
                      <span className={cnt.isActive ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {cnt.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-950 mt-1">{cnt.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCounterActive(cnt.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    {cnt.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCounter.name.trim()) return;
              const dept = orgDepartments.find((d) => d.id === newCounter.departmentId);
              addCounter({
                organizationId: org.id,
                branchId: dept?.branchId ?? orgBranches[0]?.id ?? '',
                departmentId: newCounter.departmentId,
                name: newCounter.name,
                counterNumber: newCounter.counterNumber || `C-0${orgCounters.length + 1}`,
                isActive: true,
              });
              setNewCounter({ ...newCounter, name: '', counterNumber: '' });
              flashNotice('Counter added and factored into live wait estimates.');
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-950">Add Service Counter</h2>
            <select
              value={newCounter.departmentId}
              onChange={(e) => setNewCounter((f) => ({ ...f, departmentId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              placeholder="Counter Label (e.g., OPD Suite 3)"
              value={newCounter.name}
              onChange={(e) => setNewCounter((f) => ({ ...f, name: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="text"
              required
              placeholder="Counter Number (e.g., C-03)"
              value={newCounter.counterNumber}
              onChange={(e) => setNewCounter((f) => ({ ...f, counterNumber: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Create Counter
            </button>
          </form>
        </div>
      )}

      {/* STAFF */}
      {activeTab === 'staff' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {orgStaff.map((st) => {
              const br = orgBranches.find((b) => b.id === st.branchId);
              const dept = orgDepartments.find((d) => d.id === st.departmentId);
              const cnt = orgCounters.find((c) => c.id === st.counterId);
              return (
                <div key={st.id} className="p-5 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{st.staffEmail}</span>
                      <span>·</span>
                      <span className={st.isActive ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {st.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="font-display text-base font-bold text-slate-950 mt-1">
                      {st.staffName}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {br?.name} · {dept?.name} {cnt ? `· ${cnt.counterNumber}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleStaffActive(st.id)}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                  >
                    {st.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              );
            })}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newStaff.staffName.trim() || !newStaff.staffEmail.includes('@')) return;
              addStaffMember({
                organizationId: org.id,
                ...newStaff,
              });
              setNewStaff({ ...newStaff, staffName: '', staffEmail: '' });
              flashNotice('Staff operator added and assigned.');
            }}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-bold text-slate-950">Invite Staff Operator</h2>
            <input
              type="text"
              required
              placeholder="Staff Full Name"
              value={newStaff.staffName}
              onChange={(e) => setNewStaff((f) => ({ ...f, staffName: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="email"
              required
              placeholder="Staff Work Email"
              value={newStaff.staffEmail}
              onChange={(e) => setNewStaff((f) => ({ ...f, staffEmail: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <select
              value={newStaff.branchId}
              onChange={(e) => setNewStaff((f) => ({ ...f, branchId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgBranches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <select
              value={newStaff.departmentId}
              onChange={(e) => setNewStaff((f) => ({ ...f, departmentId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgDepartments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <select
              value={newStaff.counterId}
              onChange={(e) => setNewStaff((f) => ({ ...f, counterId: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {orgCounters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.counterNumber})
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
            >
              Assign Staff Member
            </button>
          </form>
        </div>
      )}

      {/* ANALYTICS & CSV */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-950">
                Analytics &amp; Performance Reports
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Live token metrics computed directly from queue activity across branches and services.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">All Branches</option>
                {orgBranches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                Download CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Tokens', value: filteredTokens.length },
              { label: 'Completed', value: completedCount },
              { label: 'Cancelled', value: cancelledCount },
              { label: 'Missed / Skipped', value: missedCount },
            ].map((m) => (
              <div key={m.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-bold text-slate-950 mb-4">
                Tokens by Service
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={serviceChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="Completed" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Active" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Cancelled" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-base font-bold text-slate-950 mb-4">
                Peak-Hour Demand Distribution
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={peakHourData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="hour" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="tokens" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ORG SETTINGS / PROFILE */}
      {activeTab === 'profile' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const parsedThresholds = profileForm.thresholds
              .split(',')
              .map((v) => Number(v.trim()))
              .filter((n) => !Number.isNaN(n) && n > 0);
            updateOrganization(org.id, {
              name: profileForm.name,
              category: profileForm.category as OrgCategory,
              address: profileForm.address,
              phone: profileForm.phone,
              email: profileForm.email,
              operatingHours: profileForm.operatingHours,
              guestJoinEnabled: profileForm.guestJoinEnabled,
              notifyThresholds: parsedThresholds.length > 0 ? parsedThresholds : [5, 2],
              missedTokenPolicy: profileForm.missedTokenPolicy,
            });
            flashNotice('Organisation profile and queue policies saved.');
          }}
          className="max-w-2xl bg-white border border-slate-200 rounded-xl p-6 space-y-5"
        >
          <h1 className="font-display text-xl font-bold text-slate-950">
            Organisation Profile &amp; Queue Policies
          </h1>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Organisation Name
              </label>
              <input
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm((f) => ({ ...f, name: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Category</label>
              <select
                value={profileForm.category}
                onChange={(e) =>
                  setProfileForm((f) => ({ ...f, category: e.target.value as OrgCategory }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="hospital">Hospital</option>
                <option value="bank">Bank</option>
                <option value="college">College</option>
                <option value="government">Government</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Address</label>
            <input
              type="text"
              value={profileForm.address}
              onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))}
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Phone</label>
              <input
                type="text"
                value={profileForm.phone}
                onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Email</label>
              <input
                type="email"
                value={profileForm.email}
                onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Operating Hours
              </label>
              <input
                type="text"
                value={profileForm.operatingHours}
                onChange={(e) => setProfileForm((f) => ({ ...f, operatingHours: e.target.value }))}
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Notification Thresholds (People Ahead)
              </label>
              <input
                type="text"
                value={profileForm.thresholds}
                onChange={(e) => setProfileForm((f) => ({ ...f, thresholds: e.target.value }))}
                placeholder="5, 2"
                className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Missed-Token Policy
              </label>
              <select
                value={profileForm.missedTokenPolicy}
                onChange={(e) =>
                  setProfileForm((f) => ({
                    ...f,
                    missedTokenPolicy: e.target.value as 'skip_after_recall' | 'mark_missed_immediate',
                  }))
                }
                className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="skip_after_recall">Recall once before skipping</option>
                <option value="mark_missed_immediate">Mark missed immediately</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={profileForm.guestJoinEnabled}
              onChange={(e) =>
                setProfileForm((f) => ({ ...f, guestJoinEnabled: e.target.checked }))
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>Allow walk-in visitors to join queues via QR code as guests</span>
          </label>

          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800"
          >
            Save Settings
          </button>
        </form>
      )}
    </DashboardShell>
  );
}
