import { useState, type FormEvent } from 'react';
import { Building2, Plus, RotateCcw, Shield, Users } from 'lucide-react';
import type {
  Contact,
  ContactCategory,
  HouseholdLimits,
  LanguageMode,
} from '../../shared/types.js';
import { UI_STRINGS } from '../i18n/strings.js';

interface SettingsViewProps {
  language: LanguageMode;
  contacts: Contact[];
  limits: HouseholdLimits;
  onUpdateLimits: (next: HouseholdLimits) => void;
  onAddContact: (contact: Contact) => void;
  onResetDefaults: () => void;
}

export function SettingsView({
  language,
  contacts,
  limits,
  onUpdateLimits,
  onAddContact,
  onResetDefaults,
}: SettingsViewProps) {
  const t = UI_STRINGS[language].settings;
  const [draftLimits, setDraftLimits] = useState<HouseholdLimits>(limits);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRelation, setNewRelation] = useState('');
  const [newCategory, setNewCategory] = useState<ContactCategory>('family');
  const [newHospitalCode, setNewHospitalCode] = useState('');

  const handleSaveLimits = (e: FormEvent) => {
    e.preventDefault();
    onUpdateLimits(draftLimits);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  const handleAddContact = (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const isHospital = newCategory === 'hospital';
    const isTrusted = newCategory === 'trusted_contact';
    const contact: Contact = {
      id: `custom-${Date.now()}`,
      name: newName.trim(),
      aliases: [newName.trim().split(' ')[0]],
      category: newCategory,
      trustLevel: isHospital
        ? 'verified_hospital'
        : newCategory === 'utility'
          ? 'verified_utility'
          : 'verified_family',
      isTrustedApprover: isTrusted,
      relationLabel:
        newRelation.trim() ||
        (isHospital
          ? 'Preconfigured Emergency Hospital'
          : isTrusted
            ? 'Trusted Contact Approver'
            : 'Verified Family'),
      ...(isHospital && newHospitalCode.trim()
        ? {
            hospitalCode: newHospitalCode.trim(),
            emergencyDeskHint: 'Custom Verified Hospital Registry',
          }
        : {}),
    };
    onAddContact(contact);
    setNewName('');
    setNewRelation('');
    setNewHospitalCode('');
  };

  return (
    <section aria-labelledby="settings-heading" className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 id="settings-heading" className="text-xl font-bold text-stone-900 sm:text-2xl">
              {t.title}
            </h2>
            <p className="mt-1 text-base text-stone-700">{t.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              onResetDefaults();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t.resetDefaults}</span>
          </button>
        </div>
      </div>

      <form
        onSubmit={handleSaveLimits}
        className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-teal-800" aria-hidden="true" />
          <h3 className="text-lg font-bold text-stone-900">{t.limitsTitle}</h3>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-sm font-semibold text-stone-700">
              Auto-Safe Single Limit (₹)
            </span>
            <input
              type="number"
              min={500}
              step={500}
              value={draftLimits.autoSafeSingleLimitInr}
              onChange={(e) =>
                setDraftLimits((d) => ({
                  ...d,
                  autoSafeSingleLimitInr: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-stone-700">
              Trusted-Contact Threshold (₹)
            </span>
            <input
              type="number"
              min={1000}
              step={1000}
              value={draftLimits.trustedContactThresholdInr}
              onChange={(e) =>
                setDraftLimits((d) => ({
                  ...d,
                  trustedContactThresholdInr: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-stone-700">
              24h Cumulative Limit (₹)
            </span>
            <input
              type="number"
              min={5000}
              step={1000}
              value={draftLimits.dailyCumulativeLimitInr}
              onChange={(e) =>
                setDraftLimits((d) => ({
                  ...d,
                  dailyCumulativeLimitInr: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
          </label>

          <label className="block">
            <span className="text-sm font-semibold text-stone-700">
              Emergency Hospital Cap (₹)
            </span>
            <input
              type="number"
              min={10000}
              step={5000}
              value={draftLimits.emergencyHospitalLimitInr}
              onChange={(e) =>
                setDraftLimits((d) => ({
                  ...d,
                  emergencyHospitalLimitInr: Number(e.target.value) || 0,
                }))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
          </label>
        </div>

        <div className="mt-5 flex items-center gap-4">
          <button
            type="submit"
            className="min-h-[46px] rounded-xl bg-teal-800 px-5 py-2.5 text-base font-bold text-white hover:bg-teal-900"
          >
            {t.saveLimits}
          </button>
          {savedNotice && (
            <span className="text-sm font-semibold text-emerald-700" role="status">
              Limits updated!
            </span>
          )}
        </div>
      </form>

      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-teal-800" aria-hidden="true" />
          <h3 className="text-lg font-bold text-stone-900">{t.contactsTitle}</h3>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {contacts.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-stone-200 bg-stone-50 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold text-stone-900">{c.name}</div>
                {c.category === 'hospital' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-bold text-sky-900">
                    <Building2 className="h-3 w-3" aria-hidden="true" />
                    Hospital
                  </span>
                )}
                {c.isTrustedApprover && (
                  <span className="rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-bold text-teal-900">
                    Trusted Approver
                  </span>
                )}
              </div>
              <div className="mt-1 text-sm text-stone-700">{c.relationLabel}</div>
              {c.hospitalCode && (
                <div className="mt-1 text-xs font-semibold text-sky-800">
                  Code: {c.hospitalCode}
                </div>
              )}
            </div>
          ))}
        </div>

        <form onSubmit={handleAddContact} className="mt-6 border-t border-stone-200 pt-5">
          <h4 className="text-base font-bold text-stone-900">{t.addContactTitle}</h4>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name (e.g. Max Hospital)"
              aria-label="New contact name"
              className="min-h-[44px] rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as ContactCategory)}
              aria-label="Contact category"
              className="min-h-[44px] rounded-xl border border-stone-300 px-3 py-2 text-base"
            >
              <option value="family">Verified Family</option>
              <option value="trusted_contact">Trusted Contact Approver</option>
              <option value="hospital">Verified Emergency Hospital</option>
              <option value="utility">Verified Utility / Service</option>
            </select>
            <input
              type="text"
              value={newCategory === 'hospital' ? newHospitalCode : newRelation}
              onChange={(e) =>
                newCategory === 'hospital'
                  ? setNewHospitalCode(e.target.value)
                  : setNewRelation(e.target.value)
              }
              placeholder={
                newCategory === 'hospital'
                  ? 'Hospital Code (e.g. HOSP-MAX-04)'
                  : 'Relation (e.g. Uncle)'
              }
              aria-label="Relation or hospital code"
              className="min-h-[44px] rounded-xl border border-stone-300 px-3 py-2 text-base"
            />
          </div>
          <button
            type="submit"
            className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-teal-800 bg-white px-4 py-2 text-sm font-bold text-teal-800 hover:bg-teal-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Verified Entry</span>
          </button>
        </form>
      </div>
    </section>
  );
}
