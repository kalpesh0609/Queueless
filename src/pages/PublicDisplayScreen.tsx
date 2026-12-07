import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft } from 'lucide-react';
import { useQueue } from '../store/QueueContext';

export function PublicDisplayScreen() {
  const { state, getQueueMetrics } = useQueue();
  const [selectedOrgId, setSelectedOrgId] = useState<string>('org-hospital-1');
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));

  useEffect(() => {
    const id = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 15_000);
    return () => clearInterval(id);
  }, []);

  const approvedOrgs = useMemo(
    () => state.organizations.filter((o) => o.approvalStatus === 'approved'),
    [state.organizations]
  );

  const selectedOrg = approvedOrgs.find((o) => o.id === selectedOrgId) ?? approvedOrgs[0];

  const orgQueues = useMemo(() => {
    if (!selectedOrg) return [];
    return state.queues
      .filter((q) => q.organizationId === selectedOrg.id)
      .map((q) => getQueueMetrics(q.id))
      .filter((m): m is NonNullable<typeof m> => Boolean(m));
  }, [state.queues, selectedOrg, getQueueMetrics]);

  const primaryQrQueue = orgQueues[0]?.queue;
  const joinUrl =
    typeof window !== 'undefined' && primaryQrQueue
      ? `${window.location.origin}/join/${primaryQrQueue.qrJoinCode}`
      : 'https://queueless.app';

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="px-8 py-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <span className="font-display text-xl font-extrabold tracking-tight text-white">
            QUEULESS
          </span>
          <span className="text-slate-600">/</span>
          <span className="font-display text-lg font-semibold text-slate-200">
            {selectedOrg?.name}
          </span>
        </div>

        <div className="flex items-center gap-4">
          <select
            aria-label="Select organisation display"
            value={selectedOrg?.id ?? ''}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="px-3 py-1.5 text-xs bg-slate-900 border border-slate-700 text-slate-200 rounded-lg"
          >
            {approvedOrgs.map((org) => (
              <option key={org.id} value={org.id}>
                {org.name}
              </option>
            ))}
          </select>
          <span className="font-mono text-lg font-semibold text-white tabular-nums">{clock}</span>
          <Link
            to="/"
            className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Exit
          </Link>
        </div>
      </header>

      {/* Main Lobby Display Grid */}
      <main className="flex-1 p-8 max-w-[1440px] w-full mx-auto grid lg:grid-cols-12 gap-8 items-start">
        {/* Active Counters / Now Serving */}
        <div className="lg:col-span-8 space-y-6">
          <p className="text-sm font-medium text-slate-400">Now Serving &amp; Called Tokens</p>

          <div className="grid sm:grid-cols-2 gap-6">
            {orgQueues.map((m) => {
              const counter = m.currentlyServing?.counterId
                ? state.counters.find((c) => c.id === m.currentlyServing?.counterId)
                : state.counters.find((c) => c.departmentId === m.queue.departmentId);
              return (
                <div
                  key={m.queue.id}
                  className="rounded-xl bg-slate-900 border border-slate-800 p-6 flex flex-col justify-between"
                >
                  <div>
                    <p className="text-xs text-slate-400">
                      {m.branch?.name} · {m.department?.name}
                    </p>
                    <h2 className="font-display text-lg font-bold text-white mt-1">
                      {m.service?.name}
                    </h2>
                  </div>

                  <div className="my-6 py-5 border-y border-slate-800 flex items-end justify-between">
                    <div>
                      <p className="text-xs text-slate-400">Token Number</p>
                      <p className="font-mono text-5xl font-bold text-blue-400 tabular-nums mt-1">
                        {m.currentlyServing?.tokenNumber ?? '---'}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-400">Proceed To</p>
                      <p className="font-mono text-2xl font-bold text-white tabular-nums mt-1">
                        {counter?.counterNumber ?? 'Desk 1'}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-xs text-slate-400 mb-2">Up Next</p>
                    <div className="flex flex-wrap items-center gap-4 font-mono text-base font-semibold text-slate-200 tabular-nums">
                      {m.waitingTokens.slice(0, 4).length > 0 ? (
                        m.waitingTokens.slice(0, 4).map((t) => <span key={t.id}>{t.tokenNumber}</span>)
                      ) : (
                        <span className="text-xs font-sans text-slate-500">Queue clear</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Walk-in QR Join Panel */}
        <div className="lg:col-span-4 rounded-xl bg-slate-900 border border-slate-800 p-8 flex flex-col items-center text-center">
          <p className="text-xs font-medium text-blue-400">Skip the Physical Line</p>
          <h2 className="font-display text-2xl font-bold text-white mt-2">
            Scan to Join Queue Digitally
          </h2>
          <p className="text-sm text-slate-400 mt-2">
            Receive a live digital token on your phone and wait comfortably until your number is
            called.
          </p>

          <div className="mt-6 p-4 bg-white rounded-xl">
            <QRCodeSVG value={joinUrl} size={184} level="M" />
          </div>

          {primaryQrQueue && (
            <div className="mt-6 space-y-2">
              <p className="font-mono text-sm text-slate-300">{primaryQrQueue.qrJoinCode}</p>
              <Link
                to={`/join/${primaryQrQueue.qrJoinCode}`}
                className="inline-block text-xs font-semibold text-blue-400 hover:text-blue-300 underline underline-offset-4"
              >
                Open Walk-In Join Page
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
