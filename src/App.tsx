import { useEffect, useState } from 'react';
import {
  History,
  Mic,
  Settings,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { DEFAULT_CONTACTS, DEFAULT_HOUSEHOLD_LIMITS } from '../shared/defaults.js';
import type {
  ActivityRecord,
  Contact,
  HouseholdLimits,
  LanguageMode,
  SafeDecisionState,
} from '../shared/types.js';
import { ActivityView } from './components/ActivityView.js';
import { SettingsView } from './components/SettingsView.js';
import { TrustedContactView } from './components/TrustedContactView.js';
import { VoiceAssistantView } from './components/VoiceAssistantView.js';
import { UI_STRINGS } from './i18n/strings.js';
import {
  createOptionalCloudSync,
  loadStateFromStorage,
  saveStateToStorage,
} from './services/storage/persistence.js';

type ActiveTab = 'assistant' | 'trusted' | 'activity' | 'settings';

const cloudSync = createOptionalCloudSync();

export function App() {
  const [state, setState] = useState<SafeDecisionState>(() => loadStateFromStorage());
  const [activeTab, setActiveTab] = useState<ActiveTab>('assistant');

  useEffect(() => {
    saveStateToStorage(state);
  }, [state]);

  const t = UI_STRINGS[state.language];
  const pendingTrustedCount = state.activities.filter(
    (a) => a.status === 'pending_trusted_contact',
  ).length;

  const setLanguage = (language: LanguageMode) => {
    setState((prev) => ({ ...prev, language }));
  };

  const toggleTts = () => {
    setState((prev) => ({ ...prev, ttsEnabled: !prev.ttsEnabled }));
  };

  const recordActivity = (record: ActivityRecord) => {
    setState((prev) => ({
      ...prev,
      activities: [record, ...prev.activities],
    }));
    void cloudSync.syncActivity(record);
  };

  const updateTrustedDecision = (
    activityId: string,
    status: 'approved_simulated' | 'rejected_simulated',
    reviewerName: string,
    note: string,
  ) => {
    setState((prev) => {
      const nextActivities = prev.activities.map((act) => {
        if (act.id !== activityId) return act;
        const updated: ActivityRecord = {
          ...act,
          status,
          updatedAt: new Date().toISOString(),
          trustedContactReviewer: reviewerName,
          trustedContactNote: note,
        };
        void cloudSync.syncActivity(updated);
        return updated;
      });
      return { ...prev, activities: nextActivities };
    });
  };

  const handleUpdateLimits = (limits: HouseholdLimits) => {
    setState((prev) => ({ ...prev, limits }));
  };

  const handleAddContact = (contact: Contact) => {
    setState((prev) => ({ ...prev, contacts: [...prev.contacts, contact] }));
  };

  const handleClearHistory = () => {
    setState((prev) => ({ ...prev, activities: [] }));
  };

  const handleResetDefaults = () => {
    setState((prev) => ({
      ...prev,
      contacts: DEFAULT_CONTACTS,
      limits: DEFAULT_HOUSEHOLD_LIMITS,
    }));
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        {/* Persistent Prototype Simulation Disclaimer */}
        <div
          role="note"
          className="border-b border-amber-300 bg-amber-100 px-4 py-2 text-center text-xs font-bold text-amber-950 sm:text-sm"
        >
          {t.simulationBanner}
        </div>

        <div className="mx-auto flex max-w-4xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-800 text-white shadow-sm">
              <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-stone-900">
                {t.appName}
              </h1>
              <p className="text-xs font-medium text-stone-600 sm:text-sm">{t.tagline}</p>
            </div>
          </div>

          <div
            role="group"
            aria-label="Language selection"
            className="inline-flex rounded-xl border border-stone-300 bg-stone-100 p-1"
          >
            {(
              [
                { id: 'hinglish', label: 'Hinglish' },
                { id: 'hi', label: 'हिन्दी' },
                { id: 'en', label: 'English' },
              ] as const
            ).map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() => setLanguage(lang.id)}
                aria-pressed={state.language === lang.id}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-sm font-bold transition ${
                  state.language === lang.id
                    ? 'bg-teal-800 text-white shadow-sm'
                    : 'text-stone-700 hover:text-stone-950'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>

        {/* Navigation Tabs */}
        <nav aria-label="Primary navigation" className="mx-auto max-w-4xl px-4">
          <div className="grid grid-cols-4 gap-1 pb-2 sm:gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('assistant')}
              aria-current={activeTab === 'assistant' ? 'page' : undefined}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${
                activeTab === 'assistant'
                  ? 'bg-teal-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
              <span>{t.tabs.assistant}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('trusted')}
              aria-current={activeTab === 'trusted' ? 'page' : undefined}
              data-testid="nav-trusted-tab"
              className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${
                activeTab === 'trusted'
                  ? 'bg-teal-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <UserCheck className="h-4 w-4" aria-hidden="true" />
              <span>{t.tabs.trusted}</span>
              {pendingTrustedCount > 0 && (
                <span
                  data-testid="trusted-pending-badge"
                  className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-xs font-extrabold text-stone-950"
                >
                  {pendingTrustedCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              aria-current={activeTab === 'activity' ? 'page' : undefined}
              data-testid="nav-activity-tab"
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${
                activeTab === 'activity'
                  ? 'bg-teal-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <History className="h-4 w-4" aria-hidden="true" />
              <span>{t.tabs.activity}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-current={activeTab === 'settings' ? 'page' : undefined}
              data-testid="nav-settings-tab"
              className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-xs font-bold sm:flex-row sm:gap-2 sm:text-sm ${
                activeTab === 'settings'
                  ? 'bg-teal-800 text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>{t.tabs.settings}</span>
            </button>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {activeTab === 'assistant' && (
          <VoiceAssistantView
            language={state.language}
            ttsEnabled={state.ttsEnabled}
            onToggleTts={toggleTts}
            contacts={state.contacts}
            limits={state.limits}
            activities={state.activities}
            onRecordActivity={recordActivity}
            onNavigateToTrusted={() => setActiveTab('trusted')}
          />
        )}

        {activeTab === 'trusted' && (
          <TrustedContactView
            language={state.language}
            activities={state.activities}
            contacts={state.contacts}
            onApprove={(id, reviewer, note) =>
              updateTrustedDecision(id, 'approved_simulated', reviewer, note)
            }
            onReject={(id, reviewer, note) =>
              updateTrustedDecision(id, 'rejected_simulated', reviewer, note)
            }
          />
        )}

        {activeTab === 'activity' && (
          <ActivityView
            language={state.language}
            activities={state.activities}
            onClearHistory={handleClearHistory}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            language={state.language}
            contacts={state.contacts}
            limits={state.limits}
            onUpdateLimits={handleUpdateLimits}
            onAddContact={handleAddContact}
            onResetDefaults={handleResetDefaults}
          />
        )}
      </main>
    </div>
  );
}

export default App;
