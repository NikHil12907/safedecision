export type UiLanguage = 'en' | 'hi';
export type LanguageMode = 'en' | 'hi' | 'hinglish';

export type ContactCategory =
  | 'family'
  | 'hospital'
  | 'friend'
  | 'utility'
  | 'trusted_contact';

export type TrustLevel =
  | 'verified_family'
  | 'verified_hospital'
  | 'verified_utility'
  | 'unverified';

export interface Contact {
  id: string;
  name: string;
  aliases: string[];
  category: ContactCategory;
  trustLevel: TrustLevel;
  isTrustedApprover?: boolean;
  relationLabel: string;
  phoneHint?: string;
  hospitalCode?: string;
  emergencyDeskHint?: string;
}

export interface HouseholdLimits {
  autoSafeSingleLimitInr: number;
  trustedContactThresholdInr: number;
  dailyCumulativeLimitInr: number;
  emergencyHospitalLimitInr: number;
  repeatedTransferWindowHours: number;
  repeatedTransferCountThreshold: number;
  repeatedTransferAmountThresholdInr: number;
}

export type UrgencyLevel = 'low' | 'medium' | 'high' | 'critical';

export type PurposeCategory =
  | 'medical_emergency'
  | 'family_help'
  | 'bill_or_utility'
  | 'education_or_fees'
  | 'purchase_or_service'
  | 'kyc_or_account_threat'
  | 'police_or_legal_threat'
  | 'lottery_or_reward'
  | 'investment_or_crypto'
  | 'unknown';

export type UncertainField = 'amount' | 'recipient' | 'purpose';

export interface NluConfidence {
  amount: number;
  recipient: number;
  purpose: number;
  overall: number;
}

export interface LocalizedText {
  en: string;
  hi: string;
  hinglish: string;
}

export interface LocalizedSteps {
  en: string[];
  hi: string[];
  hinglish: string[];
}

export interface NluExtraction {
  rawTranscript: string;
  normalizedSummary: string;
  languageDetected: LanguageMode;
  amountInr: number | null;
  recipientQuery: string | null;
  recipientRelationshipHint: string | null;
  purpose: string | null;
  purposeCategory: PurposeCategory;
  urgency: UrgencyLevel;
  emotionalPressureSignals: string[];
  scamIndicators: string[];
  confidence: NluConfidence;
  uncertainFields: UncertainField[];
  clarificationNeeded: boolean;
  clarificationQuestions: LocalizedText;
  injectionAttemptDetected: boolean;
  source: 'gemini' | 'local-fallback';
  fallbackReason?: string;
}

export interface AudioAnalysisResponse {
  transcribed: boolean;
  transcript: string;
  extraction: NluExtraction | null;
  notice: { en: string; hi: string };
  source: 'gemini' | 'offline-manual';
}

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type RiskDecision =
  | 'NEEDS_CLARIFICATION'
  | 'ALLOW_SIMULATED'
  | 'COOL_DOWN_AND_CONFIRM'
  | 'REQUIRE_TRUSTED_CONTACT'
  | 'EMERGENCY_HOSPITAL_VERIFY'
  | 'BLOCK_SIMULATED_HIGH_RISK';

export type RecipientStatus =
  | 'verified_family'
  | 'verified_hospital'
  | 'verified_utility'
  | 'ambiguous'
  | 'unknown'
  | 'missing';

export interface TriggeredRule {
  id: string;
  severity: 'info' | 'low' | 'medium' | 'high' | 'critical';
  title: LocalizedText;
  explanation: LocalizedText;
}

export interface CumulativeStats {
  last24hTotalInr: number;
  last24hCount: number;
  sameRecipient24hCount: number;
  sameRecipient24hTotalInr: number;
  projectedTotalInr: number;
}

export interface RiskAssessment {
  riskLevel: RiskLevel;
  riskScore: number;
  decision: RiskDecision;
  matchedContact: Contact | null;
  ambiguousContacts: Contact[];
  recipientStatus: RecipientStatus;
  isEmergencyHospitalPathway: boolean;
  requiresTrustedContact: boolean;
  canSimulateProceedDirectly: boolean;
  cumulativeStats: CumulativeStats;
  triggeredRules: TriggeredRule[];
  summaryMessage: LocalizedText;
  recommendedSteps: LocalizedSteps;
  simulationNotice: LocalizedText;
}

export type TransactionStatus =
  | 'pending_trusted_contact'
  | 'approved_simulated'
  | 'rejected_simulated'
  | 'completed_simulated'
  | 'cancelled_by_user'
  | 'blocked_simulated';

export interface HospitalVerificationChecklist {
  calledHospitalDesk: boolean;
  verifiedPatientAdmission: boolean;
  confirmedHospitalCode: boolean;
}

export interface ActivityRecord {
  id: string;
  createdAt: string;
  updatedAt: string;
  fingerprint: string;
  transcript: string;
  languageMode: LanguageMode;
  amountInr: number;
  recipientDisplay: string;
  recipientContactId: string | null;
  purpose: string;
  purposeCategory: PurposeCategory;
  urgency: UrgencyLevel;
  riskLevel: RiskLevel;
  riskScore: number;
  decision: RiskDecision;
  status: TransactionStatus;
  triggeredRuleIds: string[];
  triggeredRuleSummaries: string[];
  nluSource: 'gemini' | 'local-fallback';
  trustedContactReviewer?: string;
  trustedContactNote?: string;
  hospitalChecklist?: HospitalVerificationChecklist;
  isSimulated: true;
}

export interface SafeDecisionState {
  language: UiLanguage;
  contacts: Contact[];
  limits: HouseholdLimits;
  activities: ActivityRecord[];
  ttsEnabled: boolean;
}
