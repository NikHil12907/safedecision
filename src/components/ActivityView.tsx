import { useState } from 'react';
import { History, Trash2 } from 'lucide-react';
import type { ActivityRecord, LanguageMode, TransactionStatus } from '../../shared/types.js';
import { UI_STRINGS } from '../i18n/strings.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { RiskBadge } from './RiskBadge.js';

interface ActivityViewProps {
  language: LanguageMode;
  activities: ActivityRecord[];
  onClearHistory: () => void;
}

const STATUS_BADGE: Record<TransactionStatus, { label: string; cls: string }> = {
  completed_simulated: {
    label: 'Simulated Safe Complete',
    cls: 'bg-emerald-100 text-emerald-900',
  },
  approved_simulated: {
    label: 'Trusted Contact Approved (Simulated)',
    cls: 'bg-emerald-100 text-emerald-900',
  },
  pending_trusted_contact: {
    label: 'Pending Trusted Contact',
    cls: 'bg-amber-100 text-amber-950',
  },
  rejected_simulated: {
    label: 'Trusted Contact Rejected (Simulated)',
    cls: 'bg-rose-100 text-rose-950',
  },
  blocked_simulated: {
    label: 'Blocked High Risk (Simulated)',
    cls: 'bg-rose-100 text-rose-950',
  },
  cancelled_by_user: {
    label: 'Cancelled by User',
    cls: 'bg-stone-200 text-stone-800',
  },
};

export function ActivityView({ language, activities, onClearHistory }: ActivityViewProps) {
  const t = UI_STRINGS[language].activity;
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [nowMs] = useState(() => Date.now());

  const last24h = activities.filter((a) => {
    const ts = Date.parse(a.createdAt);
    return (
      Number.isFinite(ts) &&
      nowMs - ts <= 24 * 60 * 60 * 1000 &&
      (a.status === 'completed_simulated' ||
        a.status === 'approved_simulated' ||
        a.status === 'pending_trusted_contact')
    );
  });
  const total24h = last24h.reduce((sum, a) => sum + a.amountInr, 0);
  const pendingCount = activities.filter((a) => a.status === 'pending_trusted_contact').length;
  const blockedCount = activities.filter(
    (a) => a.status === 'rejected_simulated' || a.status === 'blocked_simulated',
  ).length;

  return (
    <section aria-labelledby="activity-heading" className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="activity-heading" className="text-xl font-bold text-stone-900 sm:text-2xl">
              {t.title}
            </h2>
            <p className="mt-1 text-base text-stone-700">{t.subtitle}</p>
          </div>
          {activities.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmClearOpen(true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>{t.clearBtn}</span>
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="text-sm font-medium text-stone-600">{t.dailyTotal}</div>
            <div className="mt-1 text-2xl font-extrabold text-stone-900">
              ₹{total24h.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="text-sm font-medium text-stone-600">{t.pendingCount}</div>
            <div className="mt-1 text-2xl font-extrabold text-amber-800">{pendingCount}</div>
          </div>
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
            <div className="text-sm font-medium text-stone-600">{t.blockedCount}</div>
            <div className="mt-1 text-2xl font-extrabold text-rose-800">{blockedCount}</div>
          </div>
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <History className="mx-auto h-10 w-10 text-stone-400" aria-hidden="true" />
          <p className="mt-3 text-base font-medium text-stone-700">{t.empty}</p>
        </div>
      ) : (
        <div className="space-y-3" data-testid="activity-list">
          {activities.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <article
                key={item.id}
                data-testid={`activity-item-${item.id}`}
                className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <RiskBadge level={item.riskLevel} score={item.riskScore} size="sm" />
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <time className="text-xs font-medium text-stone-500" dateTime={item.createdAt}>
                    {new Date(item.createdAt).toLocaleString()}
                  </time>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-lg font-extrabold text-stone-900">
                    ₹{item.amountInr.toLocaleString('en-IN')} → {item.recipientDisplay}
                  </div>
                  <div className="text-sm font-medium text-stone-600">{item.purpose}</div>
                </div>

                <p className="mt-2 text-sm italic text-stone-700">“{item.transcript}”</p>

                {item.triggeredRuleSummaries.length > 0 && (
                  <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-stone-600">
                    {item.triggeredRuleSummaries.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                )}

                {item.trustedContactReviewer && (
                  <div className="mt-2 text-xs font-semibold text-stone-700">
                    Trusted Contact ({item.trustedContactReviewer}): {item.trustedContactNote}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={confirmClearOpen}
        title="Reset Demo Activity History?"
        description="This clears all saved simulated checks and verification logs from this browser."
        confirmLabel="Yes, Clear History"
        cancelLabel="Keep History"
        tone="danger"
        onConfirm={() => {
          onClearHistory();
          setConfirmClearOpen(false);
        }}
        onCancel={() => setConfirmClearOpen(false)}
      />
    </section>
  );
}
