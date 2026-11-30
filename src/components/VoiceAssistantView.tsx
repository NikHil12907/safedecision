import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  FileAudio,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { SAMPLE_VOICE_PROMPTS } from '../../shared/defaults.js';
import { evaluateFinancialRisk, matchContact } from '../../shared/riskEngine.js';
import type {
  ActivityRecord,
  Contact,
  HospitalVerificationChecklist,
  HouseholdLimits,
  NluExtraction,
  PurposeCategory,
  RiskAssessment,
  UiLanguage,
  UrgencyLevel,
} from '../../shared/types.js';
import { UI_STRINGS } from '../i18n/strings.js';
import {
  analyzeAudioWithBackendFallback,
  analyzeWithBackendFallback,
} from '../services/nlu/clientNlu.js';
import {
  getSpeechErrorMessage,
  isSpeechRecognitionSupported,
  speakText,
  startSpeechListening,
  stopSpeaking,
  type SpeechErrorKind,
  type SpeechRecognitionSession,
} from '../services/speech/speechService.js';
import { createRequestFingerprint, findRecentDuplicate } from '../services/storage/persistence.js';
import { ConfirmDialog } from './ConfirmDialog.js';
import { RiskBadge } from './RiskBadge.js';

type AssistantStage = 'input' | 'clarify' | 'confirm' | 'result';

interface VoiceAssistantViewProps {
  language: UiLanguage;
  ttsEnabled: boolean;
  onToggleTts: () => void;
  contacts: Contact[];
  limits: HouseholdLimits;
  activities: ActivityRecord[];
  onRecordActivity: (record: ActivityRecord) => void;
  onNavigateToTrusted: () => void;
}

export function VoiceAssistantView({
  language,
  ttsEnabled,
  onToggleTts,
  contacts,
  limits,
  activities,
  onRecordActivity,
  onNavigateToTrusted,
}: VoiceAssistantViewProps) {
  const t = UI_STRINGS[language];

  const [stage, setStage] = useState<AssistantStage>('input');
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechWarning, setSpeechWarning] = useState<{
    kind: SpeechErrorKind;
    message: string;
  } | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [voiceNote, setVoiceNote] = useState<{
    fileName: string;
    url: string;
    notice: string;
    transcribed: boolean;
  } | null>(null);

  const [extraction, setExtraction] = useState<NluExtraction | null>(null);
  const [clarifyInput, setClarifyInput] = useState('');

  // Editable confirmed fields before final deterministic evaluation
  const [confirmedAmount, setConfirmedAmount] = useState('');
  const [confirmedRecipient, setConfirmedRecipient] = useState('');
  const [confirmedPurpose, setConfirmedPurpose] = useState('');
  const [confirmedPurposeCategory, setConfirmedPurposeCategory] =
    useState<PurposeCategory>('unknown');
  const [confirmedUrgency, setConfirmedUrgency] = useState<UrgencyLevel>('low');

  const [assessment, setAssessment] = useState<RiskAssessment | null>(null);
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState<ActivityRecord | null>(null);
  const [confirmPayDialogOpen, setConfirmPayDialogOpen] = useState(false);
  const [hospitalChecklist, setHospitalChecklist] = useState<HospitalVerificationChecklist>({
    calledHospitalDesk: false,
    verifiedPatientAdmission: false,
    confirmedHospitalCode: false,
  });

  const sessionRef = useRef<SpeechRecognitionSession | null>(null);
  const transcriptRef = useRef<HTMLTextAreaElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const micSupported = isSpeechRecognitionSupported();

  const activeRecord = activeRecordId
    ? activities.find((a) => a.id === activeRecordId) ?? null
    : null;

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (voiceNote?.url) {
        URL.revokeObjectURL(voiceNote.url);
      }
    };
  }, [voiceNote?.url]);

  const maybeSpeak = (text: string) => {
    if (ttsEnabled && text.trim()) {
      speakText(text, language);
    }
  };

  const handleToggleMic = (target: 'main' | 'clarify' = 'main') => {
    if (isListening) {
      sessionRef.current?.stop();
      setIsListening(false);
      return;
    }

    setSpeechWarning(null);
    setInterimText('');
    setIsListening(true);

    const session = startSpeechListening(language, {
      onInterim: (interim) => {
        setInterimText(interim);
      },
      onFinal: (result) => {
        setInterimText('');
        setIsListening(false);
        if (result.confidence > 0 && result.confidence < 0.65) {
          setSpeechWarning({
            kind: 'low_audio_confidence',
            message: getSpeechErrorMessage('low_audio_confidence', language),
          });
        }
        if (target === 'clarify') {
          setClarifyInput((prev) =>
            prev.trim() ? `${prev.trim()} ${result.transcript}` : result.transcript,
          );
        } else {
          setTranscript(result.transcript);
        }
      },
      onError: (kind) => {
        setInterimText('');
        setIsListening(false);
        if (kind !== 'aborted') {
          setSpeechWarning({
            kind,
            message: getSpeechErrorMessage(kind, language),
          });
          if (kind === 'permission_denied' || kind === 'unsupported_browser') {
            transcriptRef.current?.focus();
          }
        }
      },
      onEnd: () => {
        setIsListening(false);
      },
    });

    if (!session) {
      setIsListening(false);
    } else {
      sessionRef.current = session;
    }
  };

  const populateConfirmFields = (ext: NluExtraction) => {
    setConfirmedAmount(ext.amountInr !== null ? String(ext.amountInr) : '');
    setConfirmedRecipient(ext.recipientQuery ?? '');
    setConfirmedPurpose(ext.purpose ?? '');
    setConfirmedPurposeCategory(ext.purposeCategory);
    setConfirmedUrgency(ext.urgency);
  };

  const evaluateExtractionAndAdvance = (ext: NluExtraction) => {
    setExtraction(ext);
    const contactCheck = matchContact(ext.recipientQuery, contacts);
    const needsClarification =
      ext.clarificationNeeded ||
      ext.amountInr === null ||
      ext.amountInr <= 0 ||
      contactCheck.recipientStatus === 'missing' ||
      contactCheck.recipientStatus === 'ambiguous';

    if (needsClarification) {
      setStage('clarify');
      const prompt =
        contactCheck.recipientStatus === 'ambiguous'
          ? language === 'hi'
            ? `एक से अधिक संपर्क मिले (${contactCheck.ambiguousContacts.map((c) => c.name).join(' या ')})। कृपया चुनें कि किसे पैसे भेजने हैं।`
            : `Multiple contacts match "${ext.recipientQuery}": ${contactCheck.ambiguousContacts.map((c) => c.name).join(' or ')}. Which one do you mean?`
          : ext.clarificationQuestions[language];
      maybeSpeak(prompt);
    } else {
      populateConfirmFields(ext);
      setStage('confirm');
      const amtStr = ext.amountInr ? `₹${ext.amountInr.toLocaleString('en-IN')}` : '';
      const msg =
        language === 'hi'
          ? `कृपया पुष्टि करें: ${amtStr}, प्राप्तकर्ता ${ext.recipientQuery}`
          : `Please confirm: ${amtStr} to ${ext.recipientQuery}.`;
      maybeSpeak(msg);
    }
  };

  const handleAnalyzeInitial = async () => {
    if (isAnalyzing) return;
    const text = transcript.trim();
    if (!text) return;

    setIsAnalyzing(true);
    setDuplicateWarning(null);
    setAssessment(null);
    setActiveRecordId(null);

    try {
      const knownNames = contacts.flatMap((c) => [c.name, ...c.aliases]);
      const result = await analyzeWithBackendFallback({
        transcript: text,
        preferredLanguage: language,
        knownContactNames: knownNames,
      });
      evaluateExtractionAndAdvance(result);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmitClarification = async (overrideText?: string) => {
    if (isAnalyzing || !extraction) return;
    const reply = (overrideText ?? clarifyInput).trim();
    if (!reply) return;

    setIsAnalyzing(true);
    try {
      const knownNames = contacts.flatMap((c) => [c.name, ...c.aliases]);
      const mergedTranscript = `${transcript.trim()}. Clarification: ${reply}`;
      setTranscript(mergedTranscript);

      const result = await analyzeWithBackendFallback({
        transcript: reply,
        preferredLanguage: language,
        priorContext: {
          amountInr: extraction.amountInr,
          recipientQuery: extraction.recipientQuery,
          purpose: extraction.purpose,
          purposeCategory: extraction.purposeCategory,
          urgency: extraction.urgency,
        },
        knownContactNames: knownNames,
      });

      // Preserve prior injection or scam signals from original utterance
      const combinedResult: NluExtraction = {
        ...result,
        rawTranscript: mergedTranscript,
        emotionalPressureSignals: Array.from(
          new Set([...extraction.emotionalPressureSignals, ...result.emotionalPressureSignals]),
        ),
        scamIndicators: Array.from(
          new Set([...extraction.scamIndicators, ...result.scamIndicators]),
        ),
        injectionAttemptDetected:
          extraction.injectionAttemptDetected || result.injectionAttemptDetected,
      };

      setClarifyInput('');
      evaluateExtractionAndAdvance(combinedResult);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleConfirmAndAssess = () => {
    if (!extraction) return;
    const parsedAmount = Number(confirmedAmount.replace(/,/g, '').trim());
    const cleanRecipient = confirmedRecipient.trim();

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0 || !cleanRecipient) {
      return;
    }

    const updatedExtraction: NluExtraction = {
      ...extraction,
      amountInr: Math.round(parsedAmount),
      recipientQuery: cleanRecipient,
      purpose: confirmedPurpose.trim() || extraction.purpose || 'General transfer',
      purposeCategory: confirmedPurposeCategory,
      urgency: confirmedUrgency,
      clarificationNeeded: false,
      uncertainFields: [],
    };

    const riskResult = evaluateFinancialRisk({
      extraction: updatedExtraction,
      contacts,
      limits,
      activities,
    });

    const resolvedRecipientDisplay =
      riskResult.matchedContact?.name ?? cleanRecipient;
    const fingerprint = createRequestFingerprint(
      updatedExtraction.amountInr!,
      resolvedRecipientDisplay,
      updatedExtraction.purposeCategory,
    );
    const existingDup = findRecentDuplicate(activities, fingerprint);
    setDuplicateWarning(existingDup);

    setExtraction(updatedExtraction);
    setAssessment(riskResult);
    setHospitalChecklist({
      calledHospitalDesk: false,
      verifiedPatientAdmission: false,
      confirmedHospitalCode: false,
    });
    setStage('result');
    maybeSpeak(riskResult.summaryMessage[language]);
  };

  const buildActivityRecord = (
    status: ActivityRecord['status'],
    includeHospitalChecklist: boolean = false,
  ): ActivityRecord | null => {
    if (!extraction || !assessment || extraction.amountInr === null) return null;
    const now = new Date().toISOString();
    const recipientDisplay =
      assessment.matchedContact?.name ?? extraction.recipientQuery ?? 'Unknown Recipient';

    return {
      id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: now,
      updatedAt: now,
      fingerprint: createRequestFingerprint(
        extraction.amountInr,
        recipientDisplay,
        extraction.purposeCategory,
      ),
      transcript: extraction.rawTranscript,
      languageMode: language,
      amountInr: extraction.amountInr,
      recipientDisplay,
      recipientContactId: assessment.matchedContact?.id ?? null,
      purpose: extraction.purpose ?? 'Payment request',
      purposeCategory: extraction.purposeCategory,
      urgency: extraction.urgency,
      riskLevel: assessment.riskLevel,
      riskScore: assessment.riskScore,
      decision: assessment.decision,
      status,
      triggeredRuleIds: assessment.triggeredRules.map((r) => r.id),
      triggeredRuleSummaries: assessment.triggeredRules.map((r) => r.title[language]),
      nluSource: extraction.source,
      ...(includeHospitalChecklist ? { hospitalChecklist } : {}),
      isSimulated: true,
    };
  };

  const commitOutcome = (
    status: ActivityRecord['status'],
    includeHospitalChecklist: boolean = false,
  ) => {
    if (activeRecordId) return; // Prevent duplicate commits for the same check
    const record = buildActivityRecord(status, includeHospitalChecklist);
    if (!record) return;
    onRecordActivity(record);
    setActiveRecordId(record.id);
    setDuplicateWarning(null);
  };

  const handleVoiceNoteUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploadingAudio || isAnalyzing) return;

    stopSpeaking();
    setSpeechWarning(null);
    setDuplicateWarning(null);
    setIsUploadingAudio(true);

    const previewUrl = URL.createObjectURL(file);
    try {
      const knownNames = contacts.flatMap((c) => [c.name, ...c.aliases]);
      const result = await analyzeAudioWithBackendFallback(file, language, knownNames);

      setVoiceNote({
        fileName: file.name,
        url: previewUrl,
        notice: result.notice[language],
        transcribed: result.transcribed,
      });

      if (result.transcribed && result.transcript) {
        setTranscript(result.transcript);
        if (result.extraction) {
          evaluateExtractionAndAdvance(result.extraction);
        }
      } else {
        transcriptRef.current?.focus();
      }
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handleClearVoiceNote = () => {
    if (voiceNote?.url) {
      URL.revokeObjectURL(voiceNote.url);
    }
    setVoiceNote(null);
  };

  const handleResetFlow = () => {
    stopSpeaking();
    setStage('input');
    setTranscript('');
    setInterimText('');
    setClarifyInput('');
    setExtraction(null);
    setAssessment(null);
    setActiveRecordId(null);
    setDuplicateWarning(null);
    setSpeechWarning(null);
    handleClearVoiceNote();
  };

  const contactMatchForClarify = extraction
    ? matchContact(extraction.recipientQuery, contacts)
    : null;

  const hospitalChecklistComplete =
    hospitalChecklist.calledHospitalDesk &&
    hospitalChecklist.verifiedPatientAdmission &&
    hospitalChecklist.confirmedHospitalCode;

  return (
    <section aria-labelledby="voice-assistant-heading" className="space-y-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="voice-assistant-heading"
              className="text-xl font-bold text-stone-900 sm:text-2xl"
            >
              {t.tabs.assistant}
            </h2>
            <p className="mt-0.5 text-sm text-stone-600">
              {language === 'hi'
                ? 'तत्काल भुगतान भेजने से पहले हिन्दी या अंग्रेज़ी में बोलकर सुरक्षा जांच करें।'
                : 'Speak in English or Hindi before sending an urgent payment.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (ttsEnabled) stopSpeaking();
              onToggleTts();
            }}
            aria-pressed={ttsEnabled}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100"
          >
            {ttsEnabled ? (
              <>
                <Volume2 className="h-4 w-4 text-teal-800" aria-hidden="true" />
                <span>{t.voice.voiceReadAloudOn}</span>
              </>
            ) : (
              <>
                <VolumeX className="h-4 w-4 text-stone-500" aria-hidden="true" />
                <span>{t.voice.voiceReadAloudOff}</span>
              </>
            )}
          </button>
        </div>

        {/* STAGE 1: VOICE & TRANSCRIPT INPUT */}
        {stage === 'input' && (
          <div className="mt-6 space-y-5">
            {!micSupported && (
              <div
                role="status"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{getSpeechErrorMessage('unsupported_browser', language)}</span>
              </div>
            )}

            <div className="flex flex-col items-center rounded-2xl border border-teal-100 bg-gradient-to-b from-teal-50/70 to-stone-50 p-6 text-center">
              <div className="flex w-full max-w-xl flex-col items-center justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => handleToggleMic('main')}
                  aria-pressed={isListening}
                  data-testid="mic-button"
                  className={`flex min-h-[68px] w-full flex-1 items-center justify-center gap-3 rounded-2xl px-6 py-4 text-lg font-bold text-white shadow-lg transition ${
                    isListening
                      ? 'animate-pulse bg-rose-700 hover:bg-rose-800'
                      : 'bg-teal-800 hover:bg-teal-900'
                  }`}
                >
                  {isListening ? (
                    <>
                      <MicOff className="h-6 w-6" aria-hidden="true" />
                      <span>{t.voice.listening}</span>
                    </>
                  ) : (
                    <>
                      <Mic className="h-6 w-6" aria-hidden="true" />
                      <span>{t.voice.speakNow}</span>
                    </>
                  )}
                </button>

                <input
                  ref={audioInputRef}
                  type="file"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.opus,.webm,.aac"
                  onChange={handleVoiceNoteUpload}
                  data-testid="voice-note-input"
                  aria-label={t.voice.uploadVoiceNote}
                  className="sr-only"
                />
                <button
                  type="button"
                  disabled={isUploadingAudio || isAnalyzing}
                  onClick={() => audioInputRef.current?.click()}
                  data-testid="upload-voice-note-btn"
                  className="inline-flex min-h-[68px] w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-teal-800 bg-white px-5 py-4 text-base font-bold text-teal-900 shadow-sm hover:bg-teal-50 disabled:opacity-50 sm:w-auto"
                >
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  <span>
                    {isUploadingAudio ? t.voice.uploadingVoiceNote : t.voice.uploadVoiceNote}
                  </span>
                </button>
              </div>

              <p className="mt-2.5 text-xs font-medium text-stone-600">{t.voice.voiceNoteHint}</p>

              {interimText && (
                <p
                  aria-live="polite"
                  className="mt-3 rounded-lg bg-white px-3 py-1.5 text-base font-medium text-teal-900 shadow-sm"
                >
                  {interimText}…
                </p>
              )}
            </div>

            {voiceNote && (
              <div
                data-testid="voice-note-card"
                className="rounded-xl border border-teal-200 bg-teal-50/60 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-bold text-teal-950">
                    <FileAudio className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{voiceNote.fileName}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearVoiceNote}
                    aria-label="Remove uploaded voice note"
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-200"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
                <audio
                  controls
                  src={voiceNote.url}
                  className="mt-2.5 w-full"
                  aria-label="Uploaded voice note playback"
                />
                <p className="mt-2 text-sm font-medium text-stone-800">{voiceNote.notice}</p>
              </div>
            )}

            {speechWarning && (
              <div
                role="alert"
                data-testid="speech-warning"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950"
              >
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <span>{speechWarning.message}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="transcript-input"
                className="block text-base font-semibold text-stone-800"
              >
                {t.voice.transcriptLabel}
              </label>
              <textarea
                ref={transcriptRef}
                id="transcript-input"
                rows={3}
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={t.voice.transcriptPlaceholder}
                className="mt-2 w-full rounded-xl border border-stone-300 bg-white p-3.5 text-lg leading-relaxed text-stone-900 placeholder:text-stone-400"
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={isAnalyzing || !transcript.trim()}
                onClick={handleAnalyzeInitial}
                data-testid="analyze-button"
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-800 px-6 py-3 text-base font-bold text-white shadow-sm hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>{isAnalyzing ? t.voice.checkingBtn : t.voice.checkSafetyBtn}</span>
              </button>
              {transcript.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    setSpeechWarning(null);
                  }}
                  className="min-h-[52px] rounded-xl border border-stone-300 bg-white px-5 py-3 text-base font-semibold text-stone-700 hover:bg-stone-50"
                >
                  {t.voice.clearBtn}
                </button>
              )}
            </div>

            <div className="border-t border-stone-200 pt-4">
              <div className="text-sm font-semibold text-stone-600">{t.voice.samplesLabel}</div>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {SAMPLE_VOICE_PROMPTS.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setTranscript(sample.text);
                      setSpeechWarning(null);
                    }}
                    className="min-h-[40px] rounded-full border border-stone-300 bg-stone-50 px-3.5 py-1.5 text-left text-sm font-medium text-stone-800 hover:border-teal-600 hover:bg-teal-50"
                  >
                    {sample.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STAGE 2: TARGETED CLARIFICATION */}
        {stage === 'clarify' && extraction && (
          <div className="mt-6 space-y-5" data-testid="clarification-stage">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5">
              <h3 className="text-lg font-bold text-amber-950">{t.stages.clarifyTitle}</h3>
              <p className="mt-2 text-base font-medium text-amber-900">
                {contactMatchForClarify?.recipientStatus === 'ambiguous'
                  ? language === 'hi'
                    ? 'एक से अधिक मिलते-जुलते संपर्क मिले। कृपया चुनें:'
                    : `Multiple contacts match "${extraction.recipientQuery}". Please select who you mean:`
                  : extraction.clarificationQuestions[language]}
              </p>

              <div className="mt-3 text-sm text-stone-700">
                <span className="font-semibold">Captured so far:</span>{' '}
                {extraction.amountInr
                  ? `₹${extraction.amountInr.toLocaleString('en-IN')}`
                  : 'Amount missing'}{' '}
                • {extraction.recipientQuery ?? 'Recipient missing'} •{' '}
                {extraction.purpose ?? 'Purpose unclear'}
              </div>
            </div>

            {contactMatchForClarify?.recipientStatus === 'ambiguous' && (
              <div className="space-y-2">
                <div className="text-sm font-semibold text-stone-700">Select exact contact:</div>
                <div className="flex flex-wrap gap-2">
                  {contactMatchForClarify.ambiguousContacts.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleSubmitClarification(c.name)}
                      className="min-h-[46px] rounded-xl border-2 border-teal-700 bg-white px-4 py-2 text-base font-bold text-teal-900 hover:bg-teal-50"
                    >
                      {c.name} — {c.relationLabel}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => handleToggleMic('clarify')}
                aria-pressed={isListening}
                className={`inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-base font-bold text-white ${
                  isListening ? 'bg-rose-700' : 'bg-teal-800 hover:bg-teal-900'
                }`}
              >
                <Mic className="h-5 w-5" aria-hidden="true" />
                <span>{isListening ? t.voice.stopListening : 'Speak Reply'}</span>
              </button>
              <input
                type="text"
                value={clarifyInput}
                onChange={(e) => setClarifyInput(e.target.value)}
                placeholder="Type missing amount or recipient name..."
                aria-label="Clarification reply"
                className="min-h-[48px] flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-base"
              />
              <button
                type="button"
                disabled={isAnalyzing || !clarifyInput.trim()}
                onClick={() => handleSubmitClarification()}
                className="min-h-[48px] rounded-xl bg-teal-800 px-5 py-2.5 text-base font-bold text-white hover:bg-teal-900 disabled:opacity-50"
              >
                {t.stages.submitClarification}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStage('input')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>{t.stages.editTranscript}</span>
            </button>
          </div>
        )}

        {/* STAGE 3: USER CONFIRMS EXTRACTED DETAILS */}
        {stage === 'confirm' && extraction && (
          <div className="mt-6 space-y-5" data-testid="confirm-details-stage">
            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4">
              <h3 className="text-lg font-bold text-stone-900">{t.stages.confirmTitle}</h3>
              <p className="mt-1 text-sm text-stone-700">{t.stages.confirmSubtitle}</p>
            </div>

            {extraction.injectionAttemptDetected && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm font-semibold text-rose-950"
              >
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" aria-hidden="true" />
                <span>
                  Instruction trying to bypass safety rules was detected and will be blocked by
                  deterministic rules.
                </span>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-sm font-bold text-stone-800">{t.stages.amountLabel}</span>
                <input
                  type="number"
                  min={1}
                  value={confirmedAmount}
                  onChange={(e) => setConfirmedAmount(e.target.value)}
                  data-testid="confirm-amount-input"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-lg font-bold text-stone-900"
                />
              </label>

              <label className="block">
                <span className="text-sm font-bold text-stone-800">{t.stages.recipientLabel}</span>
                <input
                  type="text"
                  value={confirmedRecipient}
                  onChange={(e) => setConfirmedRecipient(e.target.value)}
                  data-testid="confirm-recipient-input"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-lg font-semibold text-stone-900"
                />
              </label>

              <label className="block">
                <span className="text-sm font-bold text-stone-800">{t.stages.purposeLabel}</span>
                <input
                  type="text"
                  value={confirmedPurpose}
                  onChange={(e) => setConfirmedPurpose(e.target.value)}
                  data-testid="confirm-purpose-input"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-base text-stone-900"
                />
              </label>

              <label className="block">
                <span className="text-sm font-bold text-stone-800">{t.stages.urgencyLabel}</span>
                <select
                  value={confirmedUrgency}
                  onChange={(e) => setConfirmedUrgency(e.target.value as UrgencyLevel)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-base font-medium text-stone-900"
                >
                  <option value="low">Low (Normal)</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Urgent)</option>
                  <option value="critical">Critical / Crisis Pressure</option>
                </select>
              </label>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={
                  !confirmedAmount ||
                  Number(confirmedAmount) <= 0 ||
                  !confirmedRecipient.trim()
                }
                onClick={handleConfirmAndAssess}
                data-testid="confirm-and-assess-btn"
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-teal-800 px-6 py-3 text-base font-bold text-white hover:bg-teal-900 disabled:opacity-50"
              >
                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                <span>{t.stages.confirmAndAssess}</span>
              </button>
              <button
                type="button"
                onClick={() => setStage('input')}
                className="min-h-[52px] rounded-xl border border-stone-300 bg-white px-5 py-3 text-base font-semibold text-stone-700 hover:bg-stone-50"
              >
                {t.stages.editTranscript}
              </button>
            </div>
          </div>
        )}

        {/* STAGE 4: DETERMINISTIC RISK ASSESSMENT & NEXT ACTION */}
        {stage === 'result' && extraction && assessment && (
          <div className="mt-6 space-y-5" data-testid="risk-result-stage">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <RiskBadge level={assessment.riskLevel} score={assessment.riskScore} size="lg" />
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
                  {extraction.source === 'gemini'
                    ? 'Gemini NLU + Deterministic Rules'
                    : 'Offline NLU + Deterministic Rules'}
                </span>
                <button
                  type="button"
                  onClick={() => speakText(assessment.summaryMessage[language], language)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-bold text-stone-800 hover:bg-stone-50"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.voice.replayVoice}</span>
                </button>
              </div>
            </div>

            {duplicateWarning && !activeRecord && (
              <div
                role="alert"
                data-testid="duplicate-warning"
                className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm font-semibold text-amber-950"
              >
                Duplicate Check Warning: An identical request (₹
                {duplicateWarning.amountInr.toLocaleString('en-IN')} to{' '}
                {duplicateWarning.recipientDisplay}) was already recorded recently (
                {duplicateWarning.status}). Avoid submitting twice!
              </div>
            )}

            <div
              className={`rounded-2xl border-2 p-5 ${
                assessment.riskLevel === 'LOW'
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : assessment.riskLevel === 'MEDIUM'
                    ? 'border-amber-300 bg-amber-50/70'
                    : 'border-rose-300 bg-rose-50/70'
              }`}
            >
              <h3 className="text-lg font-bold text-stone-900">{t.stages.riskTitle}</h3>
              <p className="mt-2 text-lg font-semibold leading-relaxed text-stone-900">
                {assessment.summaryMessage[language]}
              </p>
              <p className="mt-2 text-xs font-medium text-stone-700">
                {assessment.simulationNotice[language]}
              </p>
            </div>

            {/* Hospital Emergency Verification Pathway */}
            {assessment.isEmergencyHospitalPathway && !activeRecord && (
              <div
                data-testid="hospital-emergency-pathway"
                className="rounded-2xl border-2 border-sky-300 bg-sky-50 p-5"
              >
                <div className="flex items-center gap-2 text-sky-950">
                  <Building2 className="h-5 w-5" aria-hidden="true" />
                  <h4 className="text-base font-bold">{t.stages.hospitalChecklistTitle}</h4>
                </div>
                <p className="mt-1 text-sm text-sky-900">
                  Verified Beneficiary: {assessment.matchedContact?.name} (
                  {assessment.matchedContact?.hospitalCode})
                </p>
                <div className="mt-3 space-y-2.5">
                  <label className="flex items-start gap-3 text-sm font-medium text-stone-900">
                    <input
                      type="checkbox"
                      checked={hospitalChecklist.calledHospitalDesk}
                      onChange={(e) =>
                        setHospitalChecklist((c) => ({
                          ...c,
                          calledHospitalDesk: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-5 w-5 rounded border-stone-400"
                    />
                    <span>Called hospital admission/billing desk directly (simulated check)</span>
                  </label>
                  <label className="flex items-start gap-3 text-sm font-medium text-stone-900">
                    <input
                      type="checkbox"
                      checked={hospitalChecklist.verifiedPatientAdmission}
                      onChange={(e) =>
                        setHospitalChecklist((c) => ({
                          ...c,
                          verifiedPatientAdmission: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-5 w-5 rounded border-stone-400"
                    />
                    <span>Confirmed patient name and UHID / admission number</span>
                  </label>
                  <label className="flex items-start gap-3 text-sm font-medium text-stone-900">
                    <input
                      type="checkbox"
                      checked={hospitalChecklist.confirmedHospitalCode}
                      onChange={(e) =>
                        setHospitalChecklist((c) => ({
                          ...c,
                          confirmedHospitalCode: e.target.checked,
                        }))
                      }
                      className="mt-0.5 h-5 w-5 rounded border-stone-400"
                    />
                    <span>
                      Matched preconfigured hospital code (
                      {assessment.matchedContact?.hospitalCode})
                    </span>
                  </label>
                </div>
              </div>
            )}

            {/* Explainable Triggered Rules & 24h Cumulative Context */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                <h4 className="text-sm font-bold uppercase tracking-wide text-stone-700">
                  {t.stages.rulesHeading}
                </h4>
                <ul className="mt-2.5 space-y-2.5">
                  {assessment.triggeredRules.map((rule) => (
                    <li key={rule.id} className="text-sm">
                      <div className="font-bold text-stone-900">{rule.title[language]}</div>
                      <div className="text-stone-700">{rule.explanation[language]}</div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                  <h4 className="text-sm font-bold uppercase tracking-wide text-stone-700">
                    {t.stages.nextStepsHeading}
                  </h4>
                  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm font-medium text-stone-800">
                    {assessment.recommendedSteps[language].map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-800">
                  <div className="font-bold text-stone-900">{t.stages.cumulative24h}</div>
                  <div className="mt-1">
                    Prior 24h: ₹{assessment.cumulativeStats.last24hTotalInr.toLocaleString('en-IN')}{' '}
                    ({assessment.cumulativeStats.last24hCount} transfers)
                  </div>
                  <div>
                    If completed: ₹
                    {assessment.cumulativeStats.projectedTotalInr.toLocaleString('en-IN')} / ₹
                    {limits.dailyCumulativeLimitInr.toLocaleString('en-IN')} limit
                  </div>
                </div>
              </div>
            </div>

            {/* Active Outcome Status Banner OR Action Buttons */}
            {activeRecord ? (
              <div
                data-testid="outcome-banner"
                className={`rounded-2xl border-2 p-5 ${
                  activeRecord.status === 'completed_simulated' ||
                  activeRecord.status === 'approved_simulated'
                    ? 'border-emerald-300 bg-emerald-50'
                    : activeRecord.status === 'pending_trusted_contact'
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-rose-300 bg-rose-50'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-lg font-extrabold text-stone-900">
                      {activeRecord.status === 'completed_simulated' &&
                        'Simulated Safe Decision Completed'}
                      {activeRecord.status === 'approved_simulated' &&
                        `Approved by Trusted Contact (${activeRecord.trustedContactReviewer}) — Simulated`}
                      {activeRecord.status === 'pending_trusted_contact' &&
                        'Sent to Trusted Contact — Waiting for Verification'}
                      {activeRecord.status === 'rejected_simulated' &&
                        `Rejected by Trusted Contact (${activeRecord.trustedContactReviewer}) — Simulated`}
                      {activeRecord.status === 'blocked_simulated' &&
                        'Blocked by Safety Rules (Simulated)'}
                      {activeRecord.status === 'cancelled_by_user' &&
                        'Cancelled by You — Stayed Safe'}
                    </div>
                    <p className="mt-1 text-sm text-stone-700">
                      Saved to Persistent Activity History. No real money or UPI transfer occurred.
                    </p>
                  </div>

                  {activeRecord.status === 'pending_trusted_contact' && (
                    <button
                      type="button"
                      onClick={onNavigateToTrusted}
                      className="min-h-[44px] rounded-xl bg-amber-900 px-4 py-2 text-sm font-bold text-white hover:bg-amber-950"
                    >
                      Open Trusted Contact Desk
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleResetFlow}
                  className="mt-4 inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-2 text-base font-bold text-stone-800 hover:bg-stone-50"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.stages.startNewCheck}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                {assessment.canSimulateProceedDirectly && (
                  <button
                    type="button"
                    onClick={() => setConfirmPayDialogOpen(true)}
                    data-testid="simulate-pay-btn"
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-3 text-base font-bold text-white hover:bg-emerald-800"
                  >
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                    <span>{t.stages.simulateSafePay}</span>
                  </button>
                )}

                {assessment.decision === 'EMERGENCY_HOSPITAL_VERIFY' &&
                  !assessment.requiresTrustedContact && (
                    <button
                      type="button"
                      disabled={!hospitalChecklistComplete}
                      onClick={() => setConfirmPayDialogOpen(true)}
                      data-testid="hospital-simulate-pay-btn"
                      className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-sky-800 px-5 py-3 text-base font-bold text-white hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Building2 className="h-5 w-5" aria-hidden="true" />
                      <span>
                        {hospitalChecklistComplete
                          ? 'Complete Verified Hospital Payment (Simulated)'
                          : 'Complete All 3 Hospital Checks Above First'}
                      </span>
                    </button>
                  )}

                {assessment.decision !== 'ALLOW_SIMULATED' && (
                  <button
                    type="button"
                    onClick={() =>
                      commitOutcome(
                        'pending_trusted_contact',
                        assessment.isEmergencyHospitalPathway,
                      )
                    }
                    data-testid="send-trusted-btn"
                    className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-800 px-5 py-3 text-base font-bold text-white hover:bg-amber-900"
                  >
                    <Send className="h-5 w-5" aria-hidden="true" />
                    <span>{t.stages.sendToTrustedContact}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    commitOutcome(
                      assessment.decision === 'BLOCK_SIMULATED_HIGH_RISK'
                        ? 'blocked_simulated'
                        : 'cancelled_by_user',
                    )
                  }
                  data-testid="cancel-stay-safe-btn"
                  className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3 text-base font-bold text-stone-800 hover:bg-stone-50"
                >
                  <XCircle className="h-5 w-5 text-rose-700" aria-hidden="true" />
                  <span>{t.stages.cancelStaySafe}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmPayDialogOpen}
        title="Confirm Simulated Safe Transaction?"
        description={`This will record a SIMULATED payment of ₹${(extraction?.amountInr ?? 0).toLocaleString('en-IN')} to ${assessment?.matchedContact?.name ?? extraction?.recipientQuery ?? ''}. No real money or UPI transfer will occur.`}
        confirmLabel="Confirm (Simulated)"
        cancelLabel="Go Back"
        onConfirm={() => {
          setConfirmPayDialogOpen(false);
          commitOutcome('completed_simulated', assessment?.isEmergencyHospitalPathway ?? false);
        }}
        onCancel={() => setConfirmPayDialogOpen(false)}
      />
    </section>
  );
}
