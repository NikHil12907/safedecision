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
import type { AudioAnalysisResponse, LanguageMode, NluExtraction } from '../../../shared/types.js';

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

export const MAX_VOICE_NOTE_BYTES = 3 * 1024 * 1024; // 3 MB raw audio cap for reliable serverless upload

const ApiAudioAnalysisResponseSchema = z.object({
  transcribed: z.boolean(),
  transcript: z.string(),
  extraction: ApiNluExtractionSchema.nullable(),
  notice: z.object({
    en: z.string(),
    hi: z.string(),
  }),
  source: z.enum(['gemini', 'offline-manual']),
});

function inferAudioMimeType(file: File): string {
  if (file.type && file.type.startsWith('audio/')) {
    return file.type;
  }
  const ext = file.name.split('.').pop()?.toLowerCase();
  const extMap: Record<string, string> = {
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    opus: 'audio/ogg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    webm: 'audio/webm',
  };
  return (ext && extMap[ext]) || 'audio/mpeg';
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function analyzeAudioWithBackendFallback(
  file: File,
  preferredLanguage: LanguageMode,
  knownContactNames: string[],
  options: AnalyzeClientOptions = {},
): Promise<AudioAnalysisResponse> {
  if (file.size > MAX_VOICE_NOTE_BYTES) {
    return {
      transcribed: false,
      transcript: '',
      extraction: null,
      source: 'offline-manual',
      notice: {
        en: `Voice note "${file.name}" exceeds the 3 MB limit. Please upload a shorter clip or type the message below.`,
        hi: `वॉइस नोट "${file.name}" 3 MB की सीमा से बड़ा है। कृपया छोटा ऑडियो अपलोड करें या नीचे टाइप करें।`,
      },
    };
  }

  const endpoint = options.endpoint ?? '/api/nlu/analyze-audio';
  const timeoutMs = options.timeoutMs ?? 15000;
  const fetchFn = options.fetchImpl ?? fetch;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const buffer = await file.arrayBuffer();
    const audioBase64 = arrayBufferToBase64(buffer);
    const mimeType = inferAudioMimeType(file);

    const response = await fetchFn(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        audioBase64,
        mimeType,
        fileName: file.name,
        preferredLanguage,
        knownContactNames,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        transcribed: false,
        transcript: '',
        extraction: null,
        source: 'offline-manual',
        notice: {
          en: `Voice note "${file.name}" attached (server returned HTTP ${response.status}). Please play the audio below and type what was said.`,
          hi: `वॉइस नोट "${file.name}" जुड़ गया है। कृपया नीचे ऑडियो सुनकर संदेश टाइप करें।`,
        },
      };
    }

    const json: unknown = await response.json();
    const validated = ApiAudioAnalysisResponseSchema.safeParse(json);
    if (!validated.success) {
      return {
        transcribed: false,
        transcript: '',
        extraction: null,
        source: 'offline-manual',
        notice: {
          en: `Voice note "${file.name}" attached. Please listen below and type the message manually.`,
          hi: `वॉइस नोट "${file.name}" जुड़ गया है। कृपया नीचे सुनकर संदेश टाइप करें।`,
        },
      };
    }

    return validated.data;
  } catch {
    return {
      transcribed: false,
      transcript: '',
      extraction: null,
      source: 'offline-manual',
      notice: {
        en: `Voice note "${file.name}" attached locally. Please play it below and type or edit the message.`,
        hi: `वॉइस नोट "${file.name}" जुड़ गया है। कृपया नीचे ऑडियो सुनकर संदेश टाइप करें।`,
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
