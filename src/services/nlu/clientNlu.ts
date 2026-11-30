import { z } from 'zod';
import { analyzeLocally } from '../../../shared/localNlu.js';
import {
  LanguageModeSchema,
  LocalizedTextSchema,
  PurposeCategorySchema,
  UncertainFieldSchema,
  UrgencyLevelSchema,
  type AnalyzeRequestInput,
} from '../../../shared/schemas.js';
import type { NluExtraction } from '../../../shared/types.js';

const ApiNluExtractionSchema = z.object({
  rawTranscript: z.string(),
  normalizedSummary: z.string(),
  languageDetected: LanguageModeSchema,
  amountInr: z.number().nullable(),
  recipientQuery: z.string().nullable(),
  recipientRelationshipHint: z.string().nullable(),
  purpose: z.string().nullable(),
  purposeCategory: PurposeCategorySchema,
  urgency: UrgencyLevelSchema,
  emotionalPressureSignals: z.array(z.string()),
  scamIndicators: z.array(z.string()),
  confidence: z.object({
    amount: z.number(),
    recipient: z.number(),
    purpose: z.number(),
    overall: z.number(),
  }),
  uncertainFields: z.array(UncertainFieldSchema),
  clarificationNeeded: z.boolean(),
  clarificationQuestions: LocalizedTextSchema,
  injectionAttemptDetected: z.boolean(),
  source: z.enum(['gemini', 'local-fallback']),
  fallbackReason: z.string().optional(),
});

export interface AnalyzeClientOptions {
  endpoint?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Calls the secure backend NLU endpoint (/api/nlu/analyze).
 * Automatically falls back to deterministic local NLU if the server is
 * unavailable, times out, or returns malformed data.
 */
export async function analyzeWithBackendFallback(
  input: AnalyzeRequestInput,
  options: AnalyzeClientOptions = {},
): Promise<NluExtraction> {
  const endpoint = options.endpoint ?? '/api/nlu/analyze';
  const timeoutMs = options.timeoutMs ?? 9000;
  const fetchFn = options.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
      signal: controller.signal,
    });

    if (!response.ok) {
      return analyzeLocally(
        input,
        `Backend returned HTTP ${response.status}; used local offline NLU`,
      );
    }

    const json: unknown = await response.json();
    const validated = ApiNluExtractionSchema.safeParse(json);
    if (!validated.success) {
      return analyzeLocally(
        input,
        'Malformed NLU response from backend; used local offline NLU',
      );
    }

    return validated.data;
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'AbortError'
        ? `Backend request timed out after ${timeoutMs}ms`
        : err instanceof Error
          ? err.message
          : 'Network unavailable';
    return analyzeLocally(input, `${reason}; used local offline NLU`);
  } finally {
    clearTimeout(timer);
  }
}
