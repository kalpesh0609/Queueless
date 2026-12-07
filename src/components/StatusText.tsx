import React, { useState } from 'react';
import type { ApprovalStatus, QueueStatus, TokenStatus } from '../types/queueless';

const TOKEN_STATUS_STYLE: Record<TokenStatus, { label: string; color: string }> = {
  waiting: { label: 'Waiting', color: 'text-slate-700' },
  notified: { label: 'Approaching', color: 'text-amber-700' },
  called: { label: 'Called to Counter', color: 'text-blue-700' },
  serving: { label: 'Now Serving', color: 'text-emerald-700' },
  completed: { label: 'Completed', color: 'text-slate-600' },
  cancelled: { label: 'Cancelled', color: 'text-rose-700' },
  missed: { label: 'Missed', color: 'text-rose-700' },
  skipped: { label: 'Skipped', color: 'text-amber-700' },
  transferred: { label: 'Transferred', color: 'text-indigo-700' },
};

const QUEUE_STATUS_STYLE: Record<QueueStatus, { label: string; color: string }> = {
  open: { label: 'Open', color: 'text-emerald-700' },
  paused: { label: 'Paused', color: 'text-amber-700' },
  closed: { label: 'Closed', color: 'text-rose-700' },
};

const APPROVAL_STYLE: Record<ApprovalStatus, { label: string; color: string }> = {
  approved: { label: 'Approved', color: 'text-emerald-700' },
  pending: { label: 'Pending Review', color: 'text-amber-700' },
  rejected: { label: 'Rejected', color: 'text-rose-700' },
  suspended: { label: 'Suspended', color: 'text-rose-700' },
};

export function TokenStatusLabel({ status }: { status: TokenStatus }) {
  const cfg = TOKEN_STATUS_STYLE[status] ?? { label: status, color: 'text-slate-700' };
  return <span className={`text-xs font-semibold whitespace-nowrap ${cfg.color}`}>{cfg.label}</span>;
}

export function QueueStatusLabel({ status }: { status: QueueStatus }) {
  const cfg = QUEUE_STATUS_STYLE[status] ?? { label: status, color: 'text-slate-700' };
  return <span className={`text-xs font-semibold whitespace-nowrap ${cfg.color}`}>{cfg.label}</span>;
}

export function ApprovalStatusLabel({ status }: { status: ApprovalStatus }) {
  const cfg = APPROVAL_STYLE[status] ?? { label: status, color: 'text-slate-700' };
  return <span className={`text-xs font-semibold whitespace-nowrap ${cfg.color}`}>{cfg.label}</span>;
}

export function SafeImage({
  src,
  alt,
  className,
  fallbackTitle,
}: {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-600 p-6 ${className ?? ''}`}
      >
        <span className="font-display text-sm font-semibold tracking-tight text-center">
          {fallbackTitle}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
