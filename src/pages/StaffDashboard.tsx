import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  History,
  Pause,
  PhoneCall,
  Play,
  QrCode,
  Radio,
  RotateCcw,
  SkipForward,
  UserCheck,
} from 'lucide-react';
import { DashboardShell, type NavItem } from '../components/DashboardShell';
import { QueueStatusLabel, TokenStatusLabel } from '../components/StatusText';
import { useQueue } from '../store/QueueContext';
import type { TokenItem } from '../types/queueless';
import { formatTimeShort, minutesSince } from '../utils/csv';

type StaffTab = 'console' | 'verify' | 'history';

export function StaffDashboard() {
  const {
    state,
    currentUser,
    loginAsRole,
    getQueueMetrics,
    callNextToken,
    recallToken,
    startServingToken,
    completeToken,
    skipOrMissToken,
    transferToken,
    setQueueStatus,
    verifyQrCode,
  } = useQueue();

  const [activeTab, setActiveTab] = useState<StaffTab>('console');
  const [selectedQueueId, setSelectedQueueId] = useState<string>('q-hosp-opd');
  const [selectedCounterId, setSelectedCounterId] = useState<string>('cnt-hosp-1');
  const [statusMessage, setStatusMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Transfer modal state
  const [transferringToken, setTransferringToken] = useState<TokenItem | null>(null);
  const [targetQueueId, setTargetQueueId] = useState<string>('');

  // QR verification state
  const [qrInput, setQrInput] = useState('');
  const [qrResult, setQrResult] = useState<{ ok: boolean; token?: TokenItem; error?: string } | null>(
    null
  );

  useEffect(() => {
    if (!currentUser) {
      loginAsRole('staff');
    }
  }, [currentUser, loginAsRole]);

  // Determine staff's assigned queues (or all open queues of their org)
  const assignedQueues = useMemo(() => {
    const orgId = currentUser?.organizationId ?? 'org-hospital-1';
    const orgQueues = state.queues.filter((q) => q.organizationId === orgId);
    return orgQueues.length > 0 ? orgQueues : state.queues;
  }, [state.queues, currentUser]);

  useEffect(() => {
    if (!assignedQueues.some((q) => q.id === selectedQueueId) && assignedQueues[0]) {
      setSelectedQueueId(assignedQueues[0].id);
    }
  }, [assignedQueues, selectedQueueId]);

  const metrics = getQueueMetrics(selectedQueueId);

  const availableCounters = useMemo(() => {
    if (!metrics) return [];
    return state.counters.filter(
      (c) => c.departmentId === metrics.queue.departmentId && c.isActive
    );
  }, [state.counters, metrics]);

  useEffect(() => {
    if (availableCounters.length > 0 && !availableCounters.some((c) => c.id === selectedCounterId)) {
      setSelectedCounterId(availableCounters[0].id);
    }
  }, [availableCounters, selectedCounterId]);

  const activeToken = useMemo(() => {
    if (!metrics) return undefined;
    const queueTokens = state.tokens.filter((t) => t.queueId === metrics.queue.id);
    return (
      queueTokens.find((t) => t.status === 'serving') ??
      queueTokens.find((t) => t.status === 'called')
    );
  }, [state.tokens, metrics]);

  const queueHistoryTokens = useMemo(() => {
    if (!metrics) return [];
    return state.tokens
      .filter(
        (t) =>
          t.queueId === metrics.queue.id &&
          ['completed', 'missed', 'skipped', 'cancelled', 'transferred'].includes(t.status)
      )
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [state.tokens, metrics]);

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusMessage({ type, text });
  };

  const handleCallNext = () => {
    if (!metrics) return;
    if (activeToken && activeToken.status === 'serving') {
      flash('err', `Complete or transfer ${activeToken.tokenNumber} before calling the next turn.`);
      return;
    }
    const res = callNextToken(metrics.queue.id, selectedCounterId);
    if (!res.ok) flash('err', res.error ?? 'Unable to call next token.');
    else flash('ok', `Called token ${res.data?.tokenNumber} to counter.`);
  };

  const handleRecall = () => {
    if (!activeToken) return;
    const res = recallToken(activeToken.id);
    if (!res.ok) flash('err', res.error ?? 'Could not recall token.');
    else flash('ok', `Recalled token ${activeToken.tokenNumber} and notified customer.`);
  };

  const handleStartService = () => {
    if (!activeToken) return;
    const res = startServingToken(activeToken.id, selectedCounterId);
    if (!res.ok) flash('err', res.error ?? 'Could not start service.');
    else flash('ok', `Service started for ${activeToken.tokenNumber}.`);
  };

  const handleComplete = () => {
    if (!activeToken) return;
    const res = completeToken(activeToken.id);
    if (!res.ok) flash('err', res.error ?? 'Could not complete service.');
    else flash('ok', `Marked ${activeToken.tokenNumber} as completed.`);
  };

  const handleSkipOrMiss = (mode: 'skipped' | 'missed') => {
    if (!activeToken) return;
    const res = skipOrMissToken(activeToken.id, mode);
    if (!res.ok) flash('err', res.error ?? `Could not mark as ${mode}.`);
    else flash('ok', `Marked ${activeToken.tokenNumber} as ${mode}.`);
  };

  const handleConfirmTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferringToken || !targetQueueId) return;
    const res = transferToken(transferringToken.id, targetQueueId);
    if (!res.ok) {
      flash('err', res.error ?? 'Transfer failed.');
    } else {
      flash('ok', `Transferred ${transferringToken.tokenNumber} -> ${res.data?.tokenNumber}.`);
      setTransferringToken(null);
      setTargetQueueId('');
    }
  };

  const handleTogglePause = () => {
    if (!metrics) return;
    const nextStatus = metrics.queue.status === 'open' ? 'paused' : 'open';
    const res = setQueueStatus(metrics.queue.id, nextStatus);
    if (res.ok) {
      flash('ok', nextStatus === 'paused' ? 'Queue paused for new calls.' : 'Queue resumed.');
    }
  };

  const handleVerifyQr = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = qrInput.replace(/^QUEULESS:/i, '').trim();
    const res = verifyQrCode(cleaned);
    if (!res.ok || !res.data) {
      setQrResult({ ok: false, error: res.error ?? 'Invalid token reference.' });
    } else {
      setQrResult({ ok: true, token: res.data });
    }
  };

  const navItems: NavItem[] = [
    {
      id: 'console',
      label: 'Counter Console',
      icon: <Radio className="h-4 w-4" />,
      badgeCount: metrics?.waitingTokens.length ?? 0,
    },
    { id: 'verify', label: 'Verify Token QR', icon: <QrCode className="h-4 w-4" /> },
    { id: 'history', label: 'Queue History', icon: <History className="h-4 w-4" /> },
  ];

  const currentCounter = availableCounters.find((c) => c.id === selectedCounterId);

  return (
    <DashboardShell
      roleLabel="Staff Operator"
      breadcrumb={
        activeTab === 'console'
          ? 'Counter Operations Console'
          : activeTab === 'verify'
          ? 'QR Token Verification'
          : 'Queue History'
      }
      navItems={navItems}
      activeTab={activeTab}
      onSelectTab={(id) => setActiveTab(id as StaffTab)}
      headerAction={
        metrics && (
          <button
            type="button"
            onClick={handleTogglePause}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              metrics.queue.status === 'open'
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
            }`}
          >
            {metrics.queue.status === 'open' ? (
              <>
                <Pause className="h-3.5 w-3.5" />
                Pause Queue
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" />
                Resume Queue
              </>
            )}
          </button>
        )
      }
    >
      {/* Queue & Counter Assignment Bar */}
      <div className="mb-6 bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{metrics?.organization?.name}</span>
            <span>·</span>
            <span>{metrics?.branch?.name}</span>
            <span>·</span>
            {metrics && <QueueStatusLabel status={metrics.queue.status} />}
          </div>
          <p className="font-display text-base font-bold text-slate-950 mt-0.5">
            {metrics?.department?.name} — {metrics?.service?.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Select assigned queue"
            value={selectedQueueId}
            onChange={(e) => {
              setSelectedQueueId(e.target.value);
              setStatusMessage(null);
            }}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
          >
            {assignedQueues.map((q) => {
              const s = state.services.find((srv) => srv.id === q.serviceId);
              return (
                <option key={q.id} value={q.id}>
                  {s?.name ?? q.id} ({q.status})
                </option>
              );
            })}
          </select>

          <select
            aria-label="Select active counter"
            value={selectedCounterId}
            onChange={(e) => setSelectedCounterId(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg"
          >
            {availableCounters.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.counterNumber})
              </option>
            ))}
          </select>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`mb-6 px-4 py-3 rounded-lg border text-sm flex items-center justify-between ${
            statusMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold opacity-70 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* COUNTER CONSOLE */}
      {activeTab === 'console' && metrics && (
        <div className="space-y-6">
          {/* Operational KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Current Token</p>
              <p className="font-mono text-2xl font-bold text-blue-700 tabular-nums mt-1.5">
                {activeToken?.tokenNumber ?? 'Idle'}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {currentCounter ? `${currentCounter.name} (${currentCounter.counterNumber})` : 'No counter'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Pending Tokens</p>
              <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                {metrics.waitingTokens.length}
              </p>
              <p className="text-xs text-slate-500 mt-1">Eligible in queue</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Completed Today</p>
              <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                {metrics.completedCount}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {metrics.missedCount} skipped/missed · {metrics.cancelledCount} cancelled
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">Avg Service Time</p>
              <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums mt-1.5">
                {metrics.avgServiceMinutes} min
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Est. wait ~{metrics.estimatedWaitMinutes} min
              </p>
            </div>
          </div>

          {/* Primary Active Token Control Deck */}
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div>
                <p className="text-xs text-slate-500">Active Counter Session</p>
                {activeToken ? (
                  <div className="mt-1.5">
                    <div className="flex items-baseline gap-4">
                      <span className="font-mono text-4xl font-bold text-slate-950 tabular-nums">
                        {activeToken.tokenNumber}
                      </span>
                      <TokenStatusLabel status={activeToken.status} />
                    </div>
                    <p className="text-sm font-medium text-slate-800 mt-2">
                      Visitor: {activeToken.customerName}
                      {activeToken.priorityLevel > 0 ? ` · Priority: ${activeToken.priorityCategory}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      Verification Ref: {activeToken.verificationCode} · Booked{' '}
                      {formatTimeShort(activeToken.createdAt)}
                    </p>
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="font-display text-xl font-bold text-slate-900">
                      Counter Ready for Next Visitor
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      Click Call Next to summon the highest-priority eligible token in line.
                    </p>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={handleCallNext}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <PhoneCall className="h-4 w-4" />
                  Call Next
                </button>

                <button
                  type="button"
                  disabled={!activeToken || activeToken.status !== 'called'}
                  onClick={handleStartService}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:bg-slate-200 disabled:text-slate-400 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <UserCheck className="h-4 w-4" />
                  Start Service
                </button>

                <button
                  type="button"
                  disabled={!activeToken || activeToken.status !== 'serving'}
                  onClick={handleComplete}
                  className="px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Complete
                </button>

                <button
                  type="button"
                  disabled={!activeToken || activeToken.status !== 'called'}
                  onClick={handleRecall}
                  className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Recall
                </button>

                <button
                  type="button"
                  disabled={!activeToken || activeToken.status !== 'called'}
                  onClick={() => handleSkipOrMiss('skipped')}
                  className="px-3.5 py-2.5 text-xs font-semibold text-amber-800 bg-white border border-amber-300 rounded-lg hover:bg-amber-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip
                </button>

                <button
                  type="button"
                  disabled={!activeToken}
                  onClick={() => {
                    if (!activeToken) return;
                    setTransferringToken(activeToken);
                    const other = state.queues.find((q) => q.id !== activeToken.queueId);
                    setTargetQueueId(other?.id ?? '');
                  }}
                  className="px-3.5 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowRightLeft className="h-3.5 w-3.5" />
                  Transfer
                </button>
              </div>
            </div>

            {/* Transfer Inline Panel */}
            {transferringToken && (
              <form
                onSubmit={handleConfirmTransfer}
                className="mt-6 pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-end gap-4"
              >
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Transfer Token {transferringToken.tokenNumber} to Destination Queue
                  </label>
                  <select
                    value={targetQueueId}
                    onChange={(e) => setTargetQueueId(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {state.queues
                      .filter((q) => q.id !== transferringToken.queueId && q.status === 'open')
                      .map((q) => {
                        const s = state.services.find((srv) => srv.id === q.serviceId);
                        const o = state.organizations.find((org) => org.id === q.organizationId);
                        return (
                          <option key={q.id} value={q.id}>
                            {o?.name} — {s?.name}
                          </option>
                        );
                      })}
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
                  >
                    Confirm Transfer
                  </button>
                  <button
                    type="button"
                    onClick={() => setTransferringToken(null)}
                    className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Waiting Queue Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-slate-950">
                Waiting Queue ({metrics.waitingTokens.length})
              </h2>
              <p className="text-xs text-slate-500">Ordered by priority tier, then sequence</p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 font-medium">Token</th>
                    <th className="py-3 px-4 font-medium">Visitor</th>
                    <th className="py-3 px-4 font-medium">Priority</th>
                    <th className="py-3 px-4 font-medium">Booked</th>
                    <th className="py-3 px-4 font-medium">Waiting</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {metrics.waitingTokens.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                        No pending tokens in this queue.
                      </td>
                    </tr>
                  ) : (
                    metrics.waitingTokens.map((tok) => (
                      <tr key={tok.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-950 tabular-nums">
                          {tok.tokenNumber}
                        </td>
                        <td className="py-3.5 px-4 font-medium text-slate-900">
                          {tok.customerName}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 capitalize">
                          {tok.priorityLevel > 0 ? (
                            <span className="font-semibold text-blue-700">
                              {tok.priorityCategory.replace(/_/g, ' ')}
                            </span>
                          ) : (
                            'Standard'
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {formatTimeShort(tok.createdAt)}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {minutesSince(tok.createdAt)} min
                        </td>
                        <td className="py-3.5 px-4">
                          <TokenStatusLabel status={tok.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setTransferringToken(tok);
                              const other = state.queues.find((q) => q.id !== tok.queueId);
                              setTargetQueueId(other?.id ?? '');
                            }}
                            className="text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap"
                          >
                            Transfer
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* QR VERIFICATION TAB */}
      {activeTab === 'verify' && (
        <div className="max-w-xl bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h1 className="font-display text-lg font-bold text-slate-950">
              Verify Customer Token QR Code
            </h1>
            <p className="text-xs text-slate-600 mt-1">
              Scan or paste a visitor&apos;s non-guessable QR verification code (for example,{' '}
              <span className="font-mono text-slate-900">QLV-8D04E9A1F732B645</span>) or token
              number to validate authenticity before serving.
            </p>
          </div>

          <form onSubmit={handleVerifyQr} className="flex gap-2">
            <input
              type="text"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="Enter QLV-... verification reference or H-005"
              className="flex-1 px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
            <button
              type="submit"
              className="px-4 py-2.5 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
            >
              Verify
            </button>
          </form>

          {qrResult && (
            <div
              className={`p-5 rounded-xl border ${
                qrResult.ok
                  ? 'bg-emerald-50/70 border-emerald-200'
                  : 'bg-rose-50 border-rose-200 text-rose-900'
              }`}
            >
              {qrResult.ok && qrResult.token ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-800">
                      Authentic Digital Token Verified
                    </span>
                    <TokenStatusLabel status={qrResult.token.status} />
                  </div>
                  <p className="font-mono text-2xl font-bold text-slate-950 tabular-nums">
                    {qrResult.token.tokenNumber}
                  </p>
                  <p className="text-sm text-slate-800">
                    Visitor: <span className="font-semibold">{qrResult.token.customerName}</span>
                  </p>
                  <p className="text-xs text-slate-600 font-mono">
                    Code: {qrResult.token.verificationCode}
                  </p>
                  {qrResult.token.status === 'called' && (
                    <button
                      type="button"
                      onClick={() => {
                        startServingToken(qrResult.token!.id, selectedCounterId);
                        setQrResult({
                          ok: true,
                          token: { ...qrResult.token!, status: 'serving' },
                        });
                      }}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                    >
                      Check In &amp; Start Serving
                    </button>
                  )}
                </div>
              ) : (
                <p className="text-sm font-medium">{qrResult.error}</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* QUEUE HISTORY TAB */}
      {activeTab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">Token</th>
                <th className="py-3 px-4 font-medium">Visitor</th>
                <th className="py-3 px-4 font-medium">Updated</th>
                <th className="py-3 px-4 font-medium">Status</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {queueHistoryTokens.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500">
                    No completed or skipped tokens yet today.
                  </td>
                </tr>
              ) : (
                queueHistoryTokens.map((tok) => (
                  <tr key={tok.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-950 tabular-nums">
                      {tok.tokenNumber}
                    </td>
                    <td className="py-3.5 px-4 text-slate-900">{tok.customerName}</td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600 tabular-nums">
                      {formatTimeShort(tok.updatedAt)}
                    </td>
                    <td className="py-3.5 px-4">
                      <TokenStatusLabel status={tok.status} />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {['missed', 'skipped'].includes(tok.status) && (
                        <button
                          type="button"
                          onClick={() => {
                            recallToken(tok.id);
                            setActiveTab('console');
                          }}
                          className="text-xs font-semibold text-blue-700 hover:text-blue-800"
                        >
                          Recall Token
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </DashboardShell>
  );
}
