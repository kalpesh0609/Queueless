import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, CheckCircle2, Clock } from 'lucide-react';
import { useQueue } from '../store/QueueContext';
import { QueueStatusLabel } from '../components/StatusText';
import type { TokenItem } from '../types/queueless';

export function QrJoinPage() {
  const { qrCode } = useParams<{ qrCode: string }>();
  const { state, currentUser, getQueueMetrics, getTokenPosition, joinQueue } = useQueue();

  const queue = state.queues.find(
    (q) => q.qrJoinCode.toUpperCase() === (qrCode ?? '').toUpperCase()
  );
  const metrics = queue ? getQueueMetrics(queue.id) : null;

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [priorityKey, setPriorityKey] = useState('standard');
  const [error, setError] = useState('');
  const [issuedToken, setIssuedToken] = useState<TokenItem | null>(null);

  if (!queue || !metrics) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <h1 className="font-display text-xl font-bold text-slate-950">Queue QR Not Found</h1>
          <p className="text-sm text-slate-600 mt-2">
            This QR code does not match an active queue. Browse live centres from the home page.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-700 rounded-lg"
          >
            Return to Queueless
          </Link>
        </div>
      </div>
    );
  }

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const pCat = metrics.organization?.priorityCategories.find((p) => p.key === priorityKey);
    const res = joinQueue({
      queueId: queue.id,
      priorityCategory: pCat?.key ?? 'standard',
      priorityLevel: pCat?.level ?? 0,
      guestName: currentUser ? undefined : guestName,
      guestPhone: currentUser ? undefined : guestPhone,
    });
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not join queue.');
      return;
    }
    setIssuedToken(res.data);
  };

  const livePos = issuedToken ? getTokenPosition(issuedToken.id) : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="bg-white border-b border-slate-200 px-6 h-16 flex items-center justify-between">
        <Link to="/" className="font-display text-lg font-extrabold text-slate-950">
          QUEULESS
        </Link>
        <Link
          to="/"
          className="text-sm font-medium text-slate-600 hover:text-slate-950 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="h-4 w-4" />
          Home
        </Link>
      </header>

      <main className="max-w-lg mx-auto px-6 py-12">
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{metrics.organization?.name}</span>
            <QueueStatusLabel status={queue.status} />
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-950 mt-1">
            {metrics.service?.name}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {metrics.branch?.name} · {metrics.department?.name}
          </p>

          {issuedToken && livePos ? (
            <div className="mt-6 space-y-6">
              <div className="flex items-center gap-2 text-emerald-700 text-sm font-semibold">
                <CheckCircle2 className="h-5 w-5" />
                <span>You are in the queue</span>
              </div>

              <div className="flex items-center justify-between gap-4 py-5 border-y border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Digital Token</p>
                  <p className="font-mono text-4xl font-bold text-blue-700 tabular-nums mt-1">
                    {issuedToken.tokenNumber}
                  </p>
                  <p className="text-xs text-slate-500 mt-2">
                    Ref: <span className="font-mono text-slate-900">{issuedToken.verificationCode}</span>
                  </p>
                </div>
                <div className="p-2 border border-slate-200 rounded-lg bg-white">
                  <QRCodeSVG value={`QUEULESS:${issuedToken.verificationCode}`} size={104} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-xs text-slate-500">Now Serving</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {livePos.currentlyServingNumber}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Ahead</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {livePos.peopleAhead}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Est. Wait</p>
                  <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                    ~{livePos.estimatedWaitMinutes}m
                  </p>
                </div>
              </div>

              <Link
                to="/display"
                className="block w-full text-center py-2.5 text-sm font-semibold text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Open Public Queue Screen
              </Link>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-3 gap-4 py-4 border-y border-slate-200">
                <div>
                  <p className="text-xs text-slate-500">Serving</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {metrics.currentlyServing?.tokenNumber ?? 'Ready'}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Waiting</p>
                  <p className="font-mono text-lg font-bold text-slate-950 tabular-nums mt-0.5">
                    {metrics.waitingTokens.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Est. Wait</p>
                  <p className="font-mono text-lg font-bold text-blue-700 tabular-nums mt-0.5">
                    ~{metrics.estimatedWaitMinutes}m
                  </p>
                </div>
              </div>

              <form onSubmit={handleJoin} className="mt-6 space-y-4">
                {!currentUser && (
                  <>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Visitor Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={guestName}
                        onChange={(e) => setGuestName(e.target.value)}
                        placeholder="Enter your name"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1.5">
                        Phone Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={guestPhone}
                        onChange={(e) => setGuestPhone(e.target.value)}
                        placeholder="+91 98200 00000"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Priority Category
                  </label>
                  <select
                    value={priorityKey}
                    onChange={(e) => setPriorityKey(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(metrics.organization?.priorityCategories ?? [])
                      .filter((p) => p.enabled)
                      .map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.label}
                        </option>
                      ))}
                  </select>
                </div>

                {error && <p className="text-xs font-medium text-rose-700">{error}</p>}

                <button
                  type="submit"
                  disabled={queue.status !== 'open'}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-blue-700 rounded-lg hover:bg-blue-800 disabled:bg-slate-300"
                >
                  Join Queue &amp; Get Digital Token
                </button>

                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  <span>
                    {metrics.remainingCapacity} tokens remaining today · QR Code {queue.qrJoinCode}
                  </span>
                </p>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
