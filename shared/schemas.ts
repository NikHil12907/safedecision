import { z } from 'zod';

export const LanguageModeSchema = z.enum(['en', 'hi', 'hinglish']);

export const UrgencyLevelSchema = z.enum(['low', 'medium', 'high', 'critical']);

export const PurposeCategorySchema = z.enum([
  'medical_emergency',
  'family_help',
  'bill_or_utility',
  'education_or_fees',
  'purchase_or_service',
  'kyc_or_account_threat',
  'police_or_legal_threat',
  'lottery_or_reward',
  'investment_or_crypto',
  'unknown',
]);

export const UncertainFieldSchema = z.enum(['amount', 'recipient', 'purpose']);

export const LocalizedTextSchema = z.object({
  en: z.string().min(1),
  hi: z.string().min(1),
  hinglish: z.string().min(1),
});

/**
 * Strict schema for raw LLM NLU response.
 * Notice: NO riskLevel, NO decision, NO approved/override fields are accepted.
 * Even if an attacker injects them, `.strip()` removes any extra fields,
 * and we explicitly flag override/bypass attempts in `injectionAttemptDetected`.
 */
export const RawAiNluResponseSchema = z
  .object({
    normalizedSummary: z.string().min(1).max(400),
    languageDetected: LanguageModeSchema,
    amountInr: z.number().finite().positive().max(100_000_000).nullable(),
    recipientQuery: z.string().min(1).max(120).nullable(),
    recipientRelationshipHint: z.string().max(80).nullable().optional().default(null),
    purpose: z.string().min(1).max(240).nullable(),
    purposeCategory: PurposeCategorySchema,
    urgency: UrgencyLevelSchema,
    emotionalPressureSignals: z.array(z.string().max(80)).max(12).default([]),
    scamIndicators: z.array(z.string().max(80)).max(12).default([]),
    confidence: z.object({
      amount: z.number().min(0).max(1),
      recipient: z.number().min(0).max(1),
      purpose: z.number().min(0).max(1),
      overall: z.number().min(0).max(1),
    }),
    uncertainFields: z.array(UncertainFieldSchema).max(3).default([]),
    clarificationNeeded: z.boolean(),
    clarificationQuestions: LocalizedTextSchema,
    injectionAttemptDetected: z.boolean().default(false),
  })
  .strip();

export const AnalyzeRequestSchema = z.object({
  transcript: z.string().trim().min(1).max(2000),
  preferredLanguage: LanguageModeSchema.optional().default('hinglish'),
  priorContext: z
    .object({
      amountInr: z.number().nullable().optional(),
      recipientQuery: z.string().nullable().optional(),
      purpose: z.string().nullable().optional(),
      purposeCategory: PurposeCategorySchema.optional(),
      urgency: UrgencyLevelSchema.optional(),
    })
    .optional(),
  knownContactNames: z.array(z.string().max(100)).max(50).optional().default([]),
});

export const RawAiAudioNluResponseSchema = RawAiNluResponseSchema.extend({
  transcript: z.string().trim().min(1).max(2000),
});

export const AnalyzeAudioRequestSchema = z.object({
  audioBase64: z.string().min(16).max(5_000_000),
  mimeType: z
    .string()
    .trim()
    .regex(/^audio\/[a-z0-9.+-]+$/i, 'Unsupported audio MIME type'),
  fileName: z.string().trim().min(1).max(160),
  preferredLanguage: LanguageModeSchema.optional().default('en'),
  knownContactNames: z.array(z.string().max(100)).max(50).optional().default([]),
});

export type AnalyzeRequestInput = z.infer<typeof AnalyzeRequestSchema>;
export type AnalyzeAudioRequestInput = z.infer<typeof AnalyzeAudioRequestSchema>;
export type RawAiNluResponse = z.infer<typeof RawAiNluResponseSchema>;
