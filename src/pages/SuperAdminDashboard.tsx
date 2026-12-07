import React, { useEffect, useMemo, useState } from 'react';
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
  Activity,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  FileText,
  LayoutDashboard,
  MessageSquareWarning,
  RotateCcw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { ApprovalStatusLabel } from '../components/StatusText';
import { useQueue } from '../store/QueueContext';
import { CATEGORY_LABELS, type OrgCategory } from '../types/queueless';
import { downloadCsv, formatTimeShort } from '../utils/csv';

type SuperTab =
  | 'overview'
  | 'verification'
  | 'organisations'
  | 'users'
  | 'analytics'
  | 'feedback'
  | 'audit';

export function SuperAdminDashboard() {
  const {
    state,
    currentUser,
    loginAsRole,
    setOrganizationApproval,
    toggleUserSuspended,
    updateFeedbackStatus,
    resetDemoData,
  } = useQueue();

  const [activeTab, setActiveTab] = useState<SuperTab>('overview');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  useEffect(() => {
    if (!currentUser) {
      loginAsRole('super_admin');
    }
  }, [currentUser, loginAsRole]);

  const pendingOrgs = useMemo(
    () => state.organizations.filter((o) => o.approvalStatus === 'pending'),
    [state.organizations]
  );

  const openComplaints = useMemo(
    () => state.feedback.filter((f) => f.status === 'open'),
    [state.feedback]
  );

  const stats = useMemo(
    () => ({
      customers: state.profiles.filter((p) => p.role === 'customer').length,
      orgs: state.organizations.length,
      branches: state.branches.length,
      staff: state.profiles.filter((p) => p.role === 'staff').length,
      tokens: state.tokens.length,
      activeQueues: state.queues.filter((q) => q.status === 'open').length,
      completed: state.tokens.filter((t) => t.status === 'completed').length,
      cancelled: state.tokens.filter((t) => t.status === 'cancelled').length,
    }),
    [state]
  );

  const categoryChartData = useMemo(() => {
    const cats: OrgCategory[] = ['hospital', 'bank', 'college', 'government', 'other'];
    return cats.map((c) => {
      const orgIds = new Set(state.organizations.filter((o) => o.category === c).map((o) => o.id));
      const catTokens = state.tokens.filter((t) => orgIds.has(t.organizationId));
      return {
        category: CATEGORY_LABELS[c].split(' ')[0],
        Organisations: orgIds.size,
        Tokens: catTokens.length,
      };
    });
  }, [state.organizations, state.tokens]);

  const filteredUsers = useMemo(
    () =>
      roleFilter === 'all'
        ? state.profiles
        : state.profiles.filter((p) => p.role === roleFilter),
    [state.profiles, roleFilter]
  );

  const handleExportPlatformReport = () => {
    const headers = ['Organisation', 'Category', 'Approval', 'Branches', 'Tokens Issued', 'Completed'];
    const rows = state.organizations.map((org) => {
      const brCount = state.branches.filter((b) => b.organizationId === org.id).length;
      const orgTokens = state.tokens.filter((t) => t.organizationId === org.id);
      return [
        org.name,
        org.category,
        org.approvalStatus,
        brCount,
        orgTokens.length,
        orgTokens.filter((t) => t.status === 'completed').length,
      ];
    });
    downloadCsv('queueless-platform-report.csv', headers, rows);
  };

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Platform Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: 'verification',
      label: 'Org Verification',
      icon: <ShieldCheck className="h-4 w-4" />,
      badgeCount: pendingOrgs.length,
    },
    { id: 'organisations', label: 'All Organisations', icon: <Building2 className="h-4 w-4" /> },
    { id: 'users', label: 'Users & Staff', icon: <Users className="h-4 w-4" /> },
    { id: 'analytics', label: 'Platform Analytics', icon: <BarChart3 className="h-4 w-4" /> },
    {
      id: 'feedback',
      label: 'Complaints & Feedback',
      icon: <MessageSquareWarning className="h-4 w-4" />,
      badgeCount: openComplaints.length,
    },
    { id: 'audit', label: 'Audit Logs', icon: <FileText className="h-4 w-4" /> },
  ];

  return (
    <DashboardShell
      roleLabel="Super Admin"
      breadcrumb="Platform Administration"
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as SuperTab)}
      headerAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportPlatformReport}
            className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={resetDemoData}
            className="px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1 whitespace-nowrap"
            title="Reset demo state"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Demo
          </button>
        </div>
      }
    >
      {/* OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="space-y-8">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Platform-Wide Administration
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Monitor verified organisations, live queue activity, account compliance, and audit
              trails across Queueless.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Registered Customers', value: stats.customers },
              { label: 'Total Organisations', value: stats.orgs },
              { label: 'Total Branches', value: stats.branches },
              { label: 'Staff Operators', value: stats.staff },
              { label: 'Total Tokens Generated', value: stats.tokens },
              { label: 'Active Queues', value: stats.activeQueues },
              { label: 'Completed Tokens', value: stats.completed },
              { label: 'Cancelled Tokens', value: stats.cancelled },
            ].map((item) => (
              <div key={item.label} className="bg-white border border-slate-200 rounded-xl p-5">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* Pending Approvals Preview */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2 className="font-display text-base font-bold text-slate-950">
                Pending Organisation Approvals ({pendingOrgs.length})
              </h2>
              <button
                type="button"
                onClick={() => setActiveTab('verification')}
                className="text-xs font-semibold text-blue-700 hover:text-blue-800"
              >
                Open Verification Queue
              </button>
            </div>
            {pendingOrgs.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">All organisation applications reviewed.</p>
            ) : (
              <div className="divide-y divide-slate-200">
                {pendingOrgs.map((org) => (
                  <div
                    key={org.id}
                    className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div>
                      <p className="font-display font-bold text-slate-950">{org.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {CATEGORY_LABELS[org.category]} · {org.address} · {org.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setOrganizationApproval(org.id, 'approved')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => setOrganizationApproval(org.id, 'rejected')}
                        className="px-3.5 py-1.5 text-xs font-semibold text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ORG VERIFICATION */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-950">
              Organisation Verification Queue
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Review newly registered service centres before publishing them to the customer
              directory.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
            {pendingOrgs.length === 0 ? (
              <div className="p-10 text-center">
                <CheckCircle2 className="h-7 w-7 text-emerald-700 mx-auto" />
                <p className="text-sm font-semibold text-slate-900 mt-3">
                  No pending verifications
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  New organisation registrations will appear here automatically.
                </p>
              </div>
            ) : (
              pendingOrgs.map((org) => (
                <div key={org.id} className="p-6 flex flex-col lg:flex-row justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span>{CATEGORY_LABELS[org.category]}</span>
                      <span>·</span>
                      <ApprovalStatusLabel status={org.approvalStatus} />
                    </div>
                    <h2 className="font-display text-lg font-bold text-slate-950 mt-1">
                      {org.name}
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">{org.description}</p>
                    <p className="text-xs text-slate-500 mt-2">
                      {org.address} · {org.phone} · {org.email}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 self-start">
                    <button
                      type="button"
                      onClick={() => setOrganizationApproval(org.id, 'approved')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                    >
                      Approve Organisation
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrganizationApproval(org.id, 'rejected')}
                      className="px-4 py-2 text-xs font-semibold text-rose-700 border border-rose-200 rounded-lg hover:bg-rose-50"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ALL ORGANISATIONS */}
      {activeTab === 'organisations' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">Organisation</th>
                <th className="py-3 px-4 font-medium">Category</th>
                <th className="py-3 px-4 font-medium text-right">Branches</th>
                <th className="py-3 px-4 font-medium text-right">Tokens</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {state.organizations.map((org) => {
                const brCount = state.branches.filter((b) => b.organizationId === org.id).length;
                const tokCount = state.tokens.filter((t) => t.organizationId === org.id).length;
                return (
                  <tr key={org.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-950">{org.name}</p>
                      <p className="text-xs text-slate-500">{org.email}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      {CATEGORY_LABELS[org.category]}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums">{brCount}</td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums">{tokCount}</td>
                    <td className="py-3.5 px-4">
                      <ApprovalStatusLabel status={org.approvalStatus} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {org.approvalStatus === 'approved' ? (
                        <button
                          type="button"
                          onClick={() => setOrganizationApproval(org.id, 'suspended')}
                          className="text-xs font-semibold text-rose-700 hover:text-rose-800"
                        >
                          Suspend
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setOrganizationApproval(org.id, 'approved')}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                        >
                          Approve / Restore
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* USERS & STAFF */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <h1 className="font-display text-xl font-bold text-slate-950">Users &amp; Staff</h1>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">All Roles</option>
              <option value="customer">Customers</option>
              <option value="staff">Staff</option>
              <option value="org_admin">Org Admins</option>
              <option value="super_admin">Super Admins</option>
            </select>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Name</th>
                  <th className="py-3 px-4 font-medium">Email</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-medium text-slate-950">{u.fullName}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">{u.email}</td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-700">{u.role}</td>
                    <td className="py-3.5 px-4 text-xs font-semibold">
                      <span className={u.isSuspended ? 'text-rose-700' : 'text-emerald-700'}>
                        {u.isSuspended ? 'Suspended' : 'Active'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {u.role !== 'super_admin' && (
                        <button
                          type="button"
                          onClick={() => toggleUserSuspended(u.id)}
                          className={`text-xs font-semibold ${
                            u.isSuspended
                              ? 'text-emerald-700 hover:text-emerald-800'
                              : 'text-rose-700 hover:text-rose-800'
                          }`}
                        >
                          {u.isSuspended ? 'Restore' : 'Suspend'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PLATFORM ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-lg font-bold text-slate-950">
              Platform Activity by Service Category
            </h1>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={categoryChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                <Tooltip />
                <Bar dataKey="Tokens" fill="#1D4ED8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Organisations" fill="#0F172A" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* COMPLAINTS & FEEDBACK */}
      {activeTab === 'feedback' && (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {state.feedback.map((fb) => {
            const org = state.organizations.find((o) => o.id === fb.organizationId);
            return (
              <div
                key={fb.id}
                className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">{org?.name}</span>
                    <span>·</span>
                    <span className="capitalize">{fb.category.replace('_', ' ')}</span>
                    <span>·</span>
                    <span className="font-mono font-semibold text-amber-700">{fb.rating}/5</span>
                    <span>·</span>
                    <span className="capitalize font-semibold text-slate-700">{fb.status}</span>
                  </div>
                  <p className="text-sm text-slate-800 mt-1.5">{fb.comment}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Submitted by {fb.customerName} · {formatTimeShort(fb.createdAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {fb.status !== 'reviewed' && (
                    <button
                      type="button"
                      onClick={() => updateFeedbackStatus(fb.id, 'reviewed')}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                    >
                      Mark Reviewed
                    </button>
                  )}
                  {fb.status !== 'resolved' && (
                    <button
                      type="button"
                      onClick={() => updateFeedbackStatus(fb.id, 'resolved')}
                      className="px-3 py-1.5 text-xs font-semibold text-emerald-700 border border-emerald-200 rounded-lg hover:bg-emerald-50"
                    >
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">Time</th>
                <th className="py-3 px-4 font-medium">Actor</th>
                <th className="py-3 px-4 font-medium">Action</th>
                <th className="py-3 px-4 font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {state.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50/70">
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {log.createdAt.slice(0, 10)} · {formatTimeShort(log.createdAt)}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-xs font-semibold text-slate-900">{log.actorName}</p>
                    <p className="text-xs text-slate-500">{log.actorRole}</p>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-blue-700 font-semibold whitespace-nowrap">
                    {log.action}
                  </td>
                  <td className="py-3.5 px-4 text-xs text-slate-700">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardShell>
  );
}
