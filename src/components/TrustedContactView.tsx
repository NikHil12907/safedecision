import { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { ActivityRecord, Contact, LanguageMode } from '../../shared/types.js';
import { UI_STRINGS } from '../i18n/strings.js';
import { RiskBadge } from './RiskBadge.js';

interface TrustedContactViewProps {
  language: LanguageMode;
  activities: ActivityRecord[];
  contacts: Contact[];
  onApprove: (activityId: string, reviewerName: string, note: string) => void;
  onReject: (activityId: string, reviewerName: string, note: string) => void;
}

export function TrustedContactView({
  language,
  activities,
  contacts,
  onApprove,
  onReject,
}: TrustedContactViewProps) {
  const t = UI_STRINGS[language].trusted;
  const approvers = contacts.filter((c) => c.isTrustedApprover);
  const [selectedReviewer, setSelectedReviewer] = useState<string>(
    approvers[0]?.name ?? 'Rohan Verma',
  );
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const pending = activities.filter((a) => a.status === 'pending_trusted_contact');
  const reviewed = activities.filter(
    (a) => a.status === 'approved_simulated' || a.status === 'rejected_simulated',
  );

  return (
    <section aria-labelledby="trusted-heading" className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="trusted-heading" className="text-xl font-bold text-stone-900 sm:text-2xl">
              {t.title}
            </h2>
            <p className="mt-1 text-base text-stone-700">{t.subtitle}</p>
          </div>
          <div className="min-w-[230px]">
            <label
              htmlFor="reviewer-select"
              className="block text-sm font-semibold text-stone-700"
            >
              {t.reviewerLabel}
            </label>
            <select
              id="reviewer-select"
              value={selectedReviewer}
              onChange={(e) => setSelectedReviewer(e.target.value)}
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-base font-medium text-stone-900"
            >
              {(approvers.length > 0
                ? approvers
                : [{ id: 'default', name: 'Rohan Verma', relationLabel: 'Son' }]
              ).map((ap) => (
                <option key={ap.id} value={ap.name}>
                  {ap.name} ({ap.relationLabel})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm font-medium text-teal-950">
          Simulated Family Desk: Approvals or rejections here simulate an independent family member
          reviewing the alert on their own phone. No real bank authorization occurs.
        </div>
      </div>

      {pending.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
          <UserCheck className="mx-auto h-10 w-10 text-teal-700" aria-hidden="true" />
          <p className="mt-3 text-lg font-medium text-stone-700">{t.pendingEmpty}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {pending.map((item) => (
            <article
              key={item.id}
              data-testid={`trusted-pending-${item.id}`}
              className="rounded-2xl border-2 border-amber-300 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5 text-amber-700" aria-hidden="true" />
                  <span className="text-sm font-bold uppercase tracking-wide text-amber-900">
                    Pending Trusted Contact Review
                  </span>
                </div>
                <RiskBadge level={item.riskLevel} score={item.riskScore} size="sm" />
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-stone-50 p-3">
                  <div className="text-xs font-semibold uppercase text-stone-500">Amount</div>
                  <div className="mt-1 text-2xl font-extrabold text-stone-900">
                    ₹{item.amountInr.toLocaleString('en-IN')}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 p-3">
                  <div className="text-xs font-semibold uppercase text-stone-500">Recipient</div>
                  <div className="mt-1 text-base font-bold text-stone-900">
                    {item.recipientDisplay}
                  </div>
                </div>
                <div className="rounded-xl bg-stone-50 p-3">
                  <div className="text-xs font-semibold uppercase text-stone-500">Purpose</div>
                  <div className="mt-1 text-base font-semibold text-stone-800">{item.purpose}</div>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
                <div className="text-xs font-semibold uppercase text-stone-500">
                  Original User Request
                </div>
                <p className="mt-1 text-base italic text-stone-800">“{item.transcript}”</p>
              </div>

              {item.hospitalChecklist && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-sm font-medium text-sky-950">
                  <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    Preconfigured Hospital Checklist:{' '}
                    {item.hospitalChecklist.calledHospitalDesk &&
                    item.hospitalChecklist.verifiedPatientAdmission
                      ? 'Hospital desk & patient admission confirmed by requester'
                      : 'Hospital verification partially completed'}
                  </span>
                </div>
              )}

              {item.triggeredRuleSummaries.length > 0 && (
                <div className="mt-4">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-stone-800">
                    <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
                    <span>Triggered Safety Rules</span>
                  </div>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
                    {item.triggeredRuleSummaries.map((summary, idx) => (
                      <li key={idx}>{summary}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4">
                <label
                  htmlFor={`note-${item.id}`}
                  className="block text-sm font-semibold text-stone-700"
                >
                  Verification Note
                </label>
                <input
                  id={`note-${item.id}`}
                  type="text"
                  value={notesById[item.id] ?? ''}
                  onChange={(e) =>
                    setNotesById((prev) => ({ ...prev, [item.id]: e.target.value }))
                  }
                  placeholder={t.notePlaceholder}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-base text-stone-900"
                />
              </div>

              <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() =>
                    onApprove(
                      item.id,
                      selectedReviewer,
                      notesById[item.id]?.trim() || 'Verified independently via phone call.',
                    )
                  }
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-bold text-white hover:bg-emerald-800"
                >
                  <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  <span>{t.approveBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onReject(
                      item.id,
                      selectedReviewer,
                      notesById[item.id]?.trim() || 'Rejected after family verification check.',
                    )
                  }
                  className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-700 px-5 py-3 text-base font-bold text-white hover:bg-rose-800"
                >
                  <XCircle className="h-5 w-5" aria-hidden="true" />
                  <span>{t.rejectBtn}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {reviewed.length > 0 && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
          <h3 className="text-lg font-bold text-stone-900">{t.historyHeading}</h3>
          <div className="mt-3 divide-y divide-stone-200">
            {reviewed.map((item) => (
              <div key={item.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="font-bold text-stone-900">
                    ₹{item.amountInr.toLocaleString('en-IN')} → {item.recipientDisplay}
                  </div>
                  <div className="text-sm text-stone-600">
                    Reviewed by {item.trustedContactReviewer}: “{item.trustedContactNote}”
                  </div>
                </div>
                <span
                  className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                    item.status === 'approved_simulated'
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-rose-100 text-rose-900'
                  }`}
                >
                  {item.status === 'approved_simulated'
                    ? 'APPROVED (SIMULATED)'
                    : 'REJECTED / BLOCKED (SIMULATED)'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
