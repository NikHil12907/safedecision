import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { DEFAULT_CONTACTS, DEFAULT_HOUSEHOLD_LIMITS } from '../../../shared/defaults.js';
import type {
  ActivityRecord,
  Contact,
  HouseholdLimits,
  LanguageMode,
  SafeDecisionState,
} from '../../../shared/types.js';

export const STORAGE_KEY = 'safedecision_state_v1';

export function getDefaultState(): SafeDecisionState {
  return {
    language: 'hinglish',
    contacts: DEFAULT_CONTACTS,
    limits: DEFAULT_HOUSEHOLD_LIMITS,
    activities: [],
    ttsEnabled: true,
  };
}

export function loadStateFromStorage(storage: Storage = window.localStorage): SafeDecisionState {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      return getDefaultState();
    }
    const parsed = JSON.parse(raw) as Partial<SafeDecisionState>;
    const defaults = getDefaultState();
    return {
      language:
        parsed.language === 'en' || parsed.language === 'hi' || parsed.language === 'hinglish'
          ? parsed.language
          : defaults.language,
      contacts: Array.isArray(parsed.contacts) && parsed.contacts.length > 0
        ? parsed.contacts
        : defaults.contacts,
      limits:
        parsed.limits && typeof parsed.limits.autoSafeSingleLimitInr === 'number'
          ? { ...defaults.limits, ...parsed.limits }
          : defaults.limits,
      activities: Array.isArray(parsed.activities) ? parsed.activities : [],
      ttsEnabled: typeof parsed.ttsEnabled === 'boolean' ? parsed.ttsEnabled : true,
    };
  } catch {
    return getDefaultState();
  }
}

export function saveStateToStorage(
  state: SafeDecisionState,
  storage: Storage = window.localStorage,
): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function createRequestFingerprint(
  amountInr: number,
  recipientDisplay: string,
  purposeCategory: string,
): string {
  const normalizedRecipient = recipientDisplay.trim().toLowerCase().replace(/\s+/g, ' ');
  return `${Math.round(amountInr)}|${normalizedRecipient}|${purposeCategory}`;
}

/**
 * Prevents accidental duplicate submissions (e.g., double tap on mic/submit
 * or re-submitting an identical pending/completed transaction within 2 minutes).
 */
export function findRecentDuplicate(
  activities: ActivityRecord[],
  fingerprint: string,
  windowMs: number = 120_000,
  nowMs: number = Date.now(),
): ActivityRecord | null {
  return (
    activities.find((act) => {
      if (act.fingerprint !== fingerprint) return false;
      if (act.status === 'cancelled_by_user' || act.status === 'rejected_simulated') {
        return false;
      }
      const ts = Date.parse(act.createdAt);
      return Number.isFinite(ts) && nowMs - ts <= windowMs;
    }) ?? null
  );
}

/**
 * Optional Supabase adapter. Only active when VITE_SUPABASE_URL and
 * VITE_SUPABASE_ANON_KEY are provided in environment variables.
 */
export class OptionalCloudSync {
  private client: SupabaseClient | null = null;

  constructor(url?: string, anonKey?: string) {
    if (url && anonKey) {
      this.client = createClient(url, anonKey);
    }
  }

  get isEnabled(): boolean {
    return this.client !== null;
  }

  async syncActivity(record: ActivityRecord): Promise<{ synced: boolean; error?: string }> {
    if (!this.client) {
      return { synced: false };
    }
    try {
      const { error } = await this.client.from('safedecision_activities').upsert({
        id: record.id,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
        amount_inr: record.amountInr,
        recipient_display: record.recipientDisplay,
        risk_level: record.riskLevel,
        decision: record.decision,
        status: record.status,
        payload: record,
      });
      if (error) {
        return { synced: false, error: error.message };
      }
      return { synced: true };
    } catch (err) {
      return {
        synced: false,
        error: err instanceof Error ? err.message : 'Supabase sync failed',
      };
    }
  }
}

export function createOptionalCloudSync(): OptionalCloudSync {
  const url = import.meta.env?.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined;
  return new OptionalCloudSync(url, key);
}

export type { Contact, HouseholdLimits, LanguageMode, SafeDecisionState };
