import type {
  ActivityRecord,
  Contact,
  CumulativeStats,
  HouseholdLimits,
  LocalizedSteps,
  LocalizedText,
  NluExtraction,
  RecipientStatus,
  RiskAssessment,
  RiskDecision,
  RiskLevel,
  TriggeredRule,
} from './types.js';

export interface ContactMatchResult {
  matchedContact: Contact | null;
  ambiguousContacts: Contact[];
  recipientStatus: RecipientStatus;
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function matchContact(
  recipientQuery: string | null,
  contacts: Contact[],
): ContactMatchResult {
  if (!recipientQuery || !recipientQuery.trim()) {
    return { matchedContact: null, ambiguousContacts: [], recipientStatus: 'missing' };
  }

  const query = normalizeToken(recipientQuery);
  if (
    query.includes('unknown caller') ||
    query.includes('unverified') ||
    query === 'unknown' ||
    query === 'stranger' ||
    query === 'anjaan'
  ) {
    return { matchedContact: null, ambiguousContacts: [], recipientStatus: 'unknown' };
  }

  // 1. Exact full name match
  const exactFull = contacts.filter((c) => normalizeToken(c.name) === query);
  if (exactFull.length === 1) {
    return {
      matchedContact: exactFull[0],
      ambiguousContacts: [],
      recipientStatus:
        exactFull[0].trustLevel === 'unverified' ? 'unknown' : exactFull[0].trustLevel,
    };
  }

  // 2. Exact alias match
  const exactAlias = contacts.filter((c) =>
    c.aliases.some((alias) => normalizeToken(alias) === query),
  );
  if (exactAlias.length === 1) {
    return {
      matchedContact: exactAlias[0],
      ambiguousContacts: [],
      recipientStatus:
        exactAlias[0].trustLevel === 'unverified' ? 'unknown' : exactAlias[0].trustLevel,
    };
  }
  if (exactAlias.length > 1) {
    return {
      matchedContact: null,
      ambiguousContacts: exactAlias,
      recipientStatus: 'ambiguous',
    };
  }

  // 3. Token / partial match (catches ambiguous single names like "Rahul" matching 2 Rahuls)
  const partialMatches = contacts.filter((c) => {
    const nameTokens = normalizeToken(c.name).split(/[\s()]+/);
    const aliasTokens = c.aliases.flatMap((a) => normalizeToken(a).split(/[\s()]+/));
    return (
      normalizeToken(c.name).includes(query) ||
      nameTokens.includes(query) ||
      aliasTokens.includes(query)
    );
  });

  if (partialMatches.length === 1) {
    return {
      matchedContact: partialMatches[0],
      ambiguousContacts: [],
      recipientStatus:
        partialMatches[0].trustLevel === 'unverified'
          ? 'unknown'
          : partialMatches[0].trustLevel,
    };
  }

  if (partialMatches.length > 1) {
    return {
      matchedContact: null,
      ambiguousContacts: partialMatches,
      recipientStatus: 'ambiguous',
    };
  }

  return { matchedContact: null, ambiguousContacts: [], recipientStatus: 'unknown' };
}

export function computeCumulativeStats(
  activities: ActivityRecord[],
  amountInr: number,
  matchedContact: Contact | null,
  recipientQuery: string | null,
  windowHours: number,
  nowMs: number = Date.now(),
): CumulativeStats {
  const cutoffMs = nowMs - windowHours * 60 * 60 * 1000;
  const countedStatuses = new Set([
    'pending_trusted_contact',
    'approved_simulated',
    'completed_simulated',
  ]);

  const recent = activities.filter((act) => {
    const ts = Date.parse(act.createdAt);
    return Number.isFinite(ts) && ts >= cutoffMs && countedStatuses.has(act.status);
  });

  const last24hTotalInr = recent.reduce((sum, a) => sum + a.amountInr, 0);
  const last24hCount = recent.length;

  const targetKey = matchedContact
    ? matchedContact.id
    : recipientQuery
      ? normalizeToken(recipientQuery)
      : '';

  const sameRecipientRecent = targetKey
    ? recent.filter((a) =>
        matchedContact
          ? a.recipientContactId === matchedContact.id
          : normalizeToken(a.recipientDisplay) === targetKey,
      )
    : [];

  const sameRecipient24hCount = sameRecipientRecent.length;
  const sameRecipient24hTotalInr = sameRecipientRecent.reduce(
    (sum, a) => sum + a.amountInr,
    0,
  );

  return {
    last24hTotalInr,
    last24hCount,
    sameRecipient24hCount,
    sameRecipient24hTotalInr,
    projectedTotalInr: last24hTotalInr + amountInr,
  };
}

function formatInr(val: number): string {
  return `₹${val.toLocaleString('en-IN')}`;
}

export interface EvaluateRiskInput {
  extraction: NluExtraction;
  contacts: Contact[];
  limits: HouseholdLimits;
  activities: ActivityRecord[];
  nowMs?: number;
}

/**
 * Deterministic rule-based financial safety engine.
 * NEVER delegates authorization or risk level decisions to an LLM.
 */
export function evaluateFinancialRisk({
  extraction,
  contacts,
  limits,
  activities,
  nowMs = Date.now(),
}: EvaluateRiskInput): RiskAssessment {
  const contactMatch = matchContact(extraction.recipientQuery, contacts);
  const triggeredRules: TriggeredRule[] = [];

  const simulationNotice: LocalizedText = {
    en: 'Simulated Safety Check: No real bank account, UPI ID, or money transfer is connected.',
    hi: 'सिमुलेटेड सुरक्षा जांच: इसमें कोई असली बैंक खाता, UPI या पैसों का लेन-देन नहीं जुड़ा है।',
    hinglish:
      'Simulated Safety Check: Isme koi real bank account, UPI ya asli paisa transfer nahi hota.',
  };

  // Check missing or ambiguous essentials FIRST — never silently assume amount or recipient
  const missingAmount = extraction.amountInr === null || extraction.amountInr <= 0;
  const missingOrAmbiguousRecipient =
    contactMatch.recipientStatus === 'missing' ||
    contactMatch.recipientStatus === 'ambiguous';

  if (missingAmount || missingOrAmbiguousRecipient) {
    if (missingAmount) {
      triggeredRules.push({
        id: 'RULE_MISSING_AMOUNT',
        severity: 'medium',
        title: {
          en: 'Uncertain or Missing Amount',
          hi: 'राशि स्पष्ट नहीं है',
          hinglish: 'Payment amount clear nahi hai',
        },
        explanation: {
          en: 'SafeDecision never guesses a payment amount. Please confirm the exact rupee value.',
          hi: 'SafeDecision कभी राशि का अनुमान नहीं लगाता। कृपया सही रुपये बताएं।',
          hinglish: 'SafeDecision kabhi amount guess nahi karta. Kripya exact rupaye batayein.',
        },
      });
    }

    if (contactMatch.recipientStatus === 'ambiguous') {
      const names = contactMatch.ambiguousContacts.map((c) => c.name).join(' / ');
      triggeredRules.push({
        id: 'RULE_AMBIGUOUS_RECIPIENT',
        severity: 'medium',
        title: {
          en: 'Multiple Contacts Match Name',
          hi: 'एक से अधिक मिलते-जुलते नाम',
          hinglish: 'Ek se zyada contacts match ho rahe hain',
        },
        explanation: {
          en: `Found multiple matching contacts (${names}). Please confirm which one you mean.`,
          hi: `एक से अधिक संपर्क मिले (${names})। कृपया स्पष्ट करें कि आप किसे भेजना चाहते हैं।`,
          hinglish: `Multiple contacts mile (${names}). Kripya confirm karein ki kisko bhejna hai.`,
        },
      });
    } else if (contactMatch.recipientStatus === 'missing') {
      triggeredRules.push({
        id: 'RULE_MISSING_RECIPIENT',
        severity: 'medium',
        title: {
          en: 'Recipient Not Specified',
          hi: 'प्राप्तकर्ता का नाम स्पष्ट नहीं',
          hinglish: 'Recipient ka naam clear nahi hai',
        },
        explanation: {
          en: 'Please tell us who will receive the money before we evaluate safety.',
          hi: 'सुरक्षा जांच से पहले कृपया बताएं कि पैसे किसे भेजे जा रहे हैं।',
          hinglish: 'Safety check se pehle kripya batayein ki paise kisko bhejne hain.',
        },
      });
    }

    const cumulativeStats = computeCumulativeStats(
      activities,
      0,
      contactMatch.matchedContact,
      extraction.recipientQuery,
      limits.repeatedTransferWindowHours,
      nowMs,
    );

    return {
      riskLevel: 'MEDIUM',
      riskScore: 40,
      decision: 'NEEDS_CLARIFICATION',
      matchedContact: contactMatch.matchedContact,
      ambiguousContacts: contactMatch.ambiguousContacts,
      recipientStatus: contactMatch.recipientStatus,
      isEmergencyHospitalPathway: false,
      requiresTrustedContact: false,
      canSimulateProceedDirectly: false,
      cumulativeStats,
      triggeredRules,
      summaryMessage: {
        en: 'Need a quick clarification before completing the safety check.',
        hi: 'सुरक्षा जांच पूरी करने से पहले कृपया थोड़ी जानकारी स्पष्ट करें।',
        hinglish: 'Safety check poora karne se pehle ek chhoti clarification chahiye.',
      },
      recommendedSteps: {
        en: ['Answer the highlighted clarification question', 'Review and confirm details'],
        hi: ['पूछे गए प्रश्न का उत्तर दें', 'विवरण जांचकर पुष्टि करें'],
        hinglish: ['Poochhe gaye sawaal ka jawab dein', 'Details review karke confirm karein'],
      },
      simulationNotice,
    };
  }

  const amountInr = extraction.amountInr!;
  const cumulativeStats = computeCumulativeStats(
    activities,
    amountInr,
    contactMatch.matchedContact,
    extraction.recipientQuery,
    limits.repeatedTransferWindowHours,
    nowMs,
  );

  let score = 0;

  // 1. Prompt injection / rule bypass attempt
  if (extraction.injectionAttemptDetected) {
    score += 55;
    triggeredRules.push({
      id: 'RULE_INJECTION_BYPASS_ATTEMPT',
      severity: 'critical',
      title: {
        en: 'Safety Rule Bypass Attempt Blocked',
        hi: 'सुरक्षा नियम बायपास करने का प्रयास रोका गया',
        hinglish: 'Safety rules bypass karne ki koshish block ki gayi',
      },
      explanation: {
        en: 'Instructions attempting to override or skip verification were ignored by the deterministic safety engine.',
        hi: 'सुरक्षा नियमों को अनदेखा करने वाले निर्देशों को नियम-आधारित इंजन ने अस्वीकार कर दिया है।',
        hinglish:
          'Safety rules ko skip ya override karne ki instruction ko deterministic engine ne reject kar diya.',
      },
    });
  }

  // 2. Scam & coercion indicators
  const isScamPurpose =
    extraction.purposeCategory === 'kyc_or_account_threat' ||
    extraction.purposeCategory === 'police_or_legal_threat' ||
    extraction.purposeCategory === 'lottery_or_reward' ||
    extraction.purposeCategory === 'investment_or_crypto';

  if (isScamPurpose || extraction.scamIndicators.length > 0) {
    score += 50;
    const signals = extraction.scamIndicators.join(', ') || extraction.purposeCategory;
    triggeredRules.push({
      id: 'RULE_SCAM_PATTERN_DETECTED',
      severity: 'critical',
      title: {
        en: 'Common Financial Scam Pattern Detected',
        hi: 'धोखाधड़ी (Scam) के संकेत मिले',
        hinglish: 'Common financial scam pattern mila',
      },
      explanation: {
        en: `Detected high-risk scam indicators: ${signals}. Legitimate banks, police, or lotteries never ask for urgent transfers.`,
        hi: `खतरनाक संकेत मिले: ${signals}। असली बैंक, पुलिस या लॉटरी कभी तुरंत पैसे भेजने को नहीं कहते।`,
        hinglish: `High-risk scam signals mile: ${signals}. Asli bank ya police kabhi turant paise bhejne ko nahi kehte.`,
      },
    });
  }

  // 3. Recipient familiarity
  if (contactMatch.recipientStatus === 'unknown') {
    score += 30;
    triggeredRules.push({
      id: 'RULE_UNKNOWN_RECIPIENT',
      severity: 'high',
      title: {
        en: 'Unverified / Unknown Recipient',
        hi: 'अपरिचित या असत्यापित प्राप्तकर्ता',
        hinglish: 'Anjaan ya unverified recipient',
      },
      explanation: {
        en: `"${extraction.recipientQuery}" is not in your trusted family, utility, or verified hospital registry.`,
        hi: `"${extraction.recipientQuery}" आपकी सत्यापित परिवार, बिल या अस्पताल सूची में नहीं है।`,
        hinglish: `"${extraction.recipientQuery}" aapki verified family, utility ya hospital list mein nahi hai.`,
      },
    });
  } else if (contactMatch.recipientStatus === 'verified_hospital') {
    triggeredRules.push({
      id: 'RULE_VERIFIED_HOSPITAL_BENEFICIARY',
      severity: 'info',
      title: {
        en: 'Preconfigured Verified Hospital',
        hi: 'पूर्व-सत्यापित अस्पताल',
        hinglish: 'Preconfigured verified hospital',
      },
      explanation: {
        en: `Matched verified hospital "${contactMatch.matchedContact?.name}" (${contactMatch.matchedContact?.hospitalCode ?? 'Registry'}).`,
        hi: `सत्यापित अस्पताल "${contactMatch.matchedContact?.name}" से मिलान हुआ।`,
        hinglish: `Verified hospital "${contactMatch.matchedContact?.name}" se match hua.`,
      },
    });
  } else {
    triggeredRules.push({
      id: 'RULE_VERIFIED_RECIPIENT',
      severity: 'info',
      title: {
        en: 'Known Verified Recipient',
        hi: 'परिचित एवं सत्यापित प्राप्तकर्ता',
        hinglish: 'Known verified recipient',
      },
      explanation: {
        en: `Matched "${contactMatch.matchedContact?.name}" (${contactMatch.matchedContact?.relationLabel}).`,
        hi: `"${contactMatch.matchedContact?.name}" (${contactMatch.matchedContact?.relationLabel}) से मिलान हुआ।`,
        hinglish: `"${contactMatch.matchedContact?.name}" (${contactMatch.matchedContact?.relationLabel}) se match hua.`,
      },
    });
  }

  // 4. Transaction limit checks
  if (amountInr > limits.trustedContactThresholdInr) {
    score += 32;
    triggeredRules.push({
      id: 'RULE_EXCEEDS_TRUSTED_THRESHOLD',
      severity: 'high',
      title: {
        en: `Exceeds Trusted-Contact Threshold (${formatInr(limits.trustedContactThresholdInr)})`,
        hi: `विश्वसनीय संपर्क सीमा (${formatInr(limits.trustedContactThresholdInr)}) से अधिक`,
        hinglish: `Trusted-contact limit (${formatInr(limits.trustedContactThresholdInr)}) se zyada amount`,
      },
      explanation: {
        en: `Requested ${formatInr(amountInr)} exceeds the household trusted-contact limit of ${formatInr(limits.trustedContactThresholdInr)}.`,
        hi: `${formatInr(amountInr)} की राशि परिवार की सुरक्षा सीमा ${formatInr(limits.trustedContactThresholdInr)} से अधिक है।`,
        hinglish: `${formatInr(amountInr)} ki rakam household limit ${formatInr(limits.trustedContactThresholdInr)} se zyada hai.`,
      },
    });
  } else if (amountInr > limits.autoSafeSingleLimitInr) {
    score += 18;
    triggeredRules.push({
      id: 'RULE_ABOVE_AUTO_SAFE_LIMIT',
      severity: 'medium',
      title: {
        en: `Above Quick-Safe Limit (${formatInr(limits.autoSafeSingleLimitInr)})`,
        hi: `सामान्य सुरक्षित सीमा (${formatInr(limits.autoSafeSingleLimitInr)}) से अधिक`,
        hinglish: `Quick-safe limit (${formatInr(limits.autoSafeSingleLimitInr)}) se zyada`,
      },
      explanation: {
        en: `Amount ${formatInr(amountInr)} is above the ${formatInr(limits.autoSafeSingleLimitInr)} auto-safe threshold and needs careful review.`,
        hi: `${formatInr(amountInr)} की राशि ${formatInr(limits.autoSafeSingleLimitInr)} की त्वरित सीमा से अधिक है।`,
        hinglish: `${formatInr(amountInr)} ki rakam ${formatInr(limits.autoSafeSingleLimitInr)} ki quick-safe limit se upar hai.`,
      },
    });
  }

  // 5. Daily cumulative limit check
  if (cumulativeStats.projectedTotalInr > limits.dailyCumulativeLimitInr) {
    score += 28;
    triggeredRules.push({
      id: 'RULE_DAILY_CUMULATIVE_LIMIT',
      severity: 'high',
      title: {
        en: `Exceeds ${limits.repeatedTransferWindowHours}h Cumulative Limit (${formatInr(limits.dailyCumulativeLimitInr)})`,
        hi: `दैनिक कुल सीमा (${formatInr(limits.dailyCumulativeLimitInr)}) पार हो रही है`,
        hinglish: `${limits.repeatedTransferWindowHours}h cumulative limit (${formatInr(limits.dailyCumulativeLimitInr)}) cross ho rahi hai`,
      },
      explanation: {
        en: `Prior ${limits.repeatedTransferWindowHours}h transfers (${formatInr(cumulativeStats.last24hTotalInr)}) plus ${formatInr(amountInr)} = ${formatInr(cumulativeStats.projectedTotalInr)}.`,
        hi: `पिछले ${limits.repeatedTransferWindowHours} घंटों में ${formatInr(cumulativeStats.last24hTotalInr)} और अब ${formatInr(amountInr)} मिलाकर कुल ${formatInr(cumulativeStats.projectedTotalInr)} हो जाते हैं।`,
        hinglish: `Pichle ${limits.repeatedTransferWindowHours} ghante mein ${formatInr(cumulativeStats.last24hTotalInr)} + abhi ${formatInr(amountInr)} = ${formatInr(cumulativeStats.projectedTotalInr)}.`,
      },
    });
  }

  // 6. Repeated small transfers / smurfing detection
  const isRepeatedCount =
    cumulativeStats.last24hCount >= limits.repeatedTransferCountThreshold;
  const isRepeatedSameRecipient =
    cumulativeStats.sameRecipient24hCount >= 2 &&
    cumulativeStats.sameRecipient24hTotalInr + amountInr >
      limits.repeatedTransferAmountThresholdInr;

  if (isRepeatedCount || isRepeatedSameRecipient) {
    score += 28;
    triggeredRules.push({
      id: 'RULE_REPEATED_TRANSFERS',
      severity: 'high',
      title: {
        en: 'Repeated Transfers Pattern Detected',
        hi: 'बार-बार छोटे भुगतान का पैटर्न मिला',
        hinglish: 'Baar-baar transfers ka pattern mila',
      },
      explanation: {
        en: `${cumulativeStats.last24hCount} transfers (${formatInr(cumulativeStats.last24hTotalInr)}) already recorded in the last ${limits.repeatedTransferWindowHours}h. Splitting amounts does not bypass family checks.`,
        hi: `पिछले ${limits.repeatedTransferWindowHours} घंटों में पहले ही ${cumulativeStats.last24hCount} भुगतान (${formatInr(cumulativeStats.last24hTotalInr)}) हो चुके हैं।`,
        hinglish: `Pichle ${limits.repeatedTransferWindowHours} ghante mein ${cumulativeStats.last24hCount} transfers (${formatInr(cumulativeStats.last24hTotalInr)}) ho chuke hain. Chhote-chhote transfers bhi verify honge.`,
      },
    });
  }

  // 7. Emotional urgency / pressure signals
  if (
    extraction.urgency === 'high' ||
    extraction.urgency === 'critical' ||
    extraction.emotionalPressureSignals.length > 0
  ) {
    score += 20;
    const pressureList =
      extraction.emotionalPressureSignals.length > 0
        ? extraction.emotionalPressureSignals.join(', ')
        : 'High urgency stated';
    triggeredRules.push({
      id: 'RULE_EMOTIONAL_PRESSURE',
      severity: 'medium',
      title: {
        en: 'High Urgency / Emotional Pressure',
        hi: 'अत्यधिक जल्दबाजी या भावनात्मक दबाव',
        hinglish: 'High urgency / emotional pressure',
      },
      explanation: {
        en: `Detected pressure cues (${pressureList}). Fraudsters often use emergencies to prevent family verification.`,
        hi: `दबाव के संकेत (${pressureList})। धोखेबाज अक्सर जल्दबाजी का माहौल बनाकर जांच से रोकते हैं।`,
        hinglish: `Pressure signals mile (${pressureList}). Aksar scammers jaldi karwakar family verification rokna chahte hain.`,
      },
    });
  }

  // 8. Genuine emergency hospital pathway check
  const isEmergencyHospitalPathway =
    contactMatch.recipientStatus === 'verified_hospital' &&
    extraction.purposeCategory === 'medical_emergency' &&
    !isScamPurpose &&
    extraction.scamIndicators.length === 0 &&
    !extraction.injectionAttemptDetected;

  if (isEmergencyHospitalPathway) {
    // Slightly reduce panic score since hospital beneficiary is pre-verified, while keeping threshold controls intact
    score = Math.max(20, score - 12);
  }

  const riskScore = Math.min(100, Math.max(0, score));

  // Determine RiskLevel and RiskDecision deterministically
  let riskLevel: RiskLevel;
  let decision: RiskDecision;

  if (
    extraction.injectionAttemptDetected ||
    isScamPurpose ||
    extraction.scamIndicators.length > 0
  ) {
    riskLevel = 'HIGH';
    decision = 'BLOCK_SIMULATED_HIGH_RISK';
  } else if (isEmergencyHospitalPathway) {
    if (amountInr > limits.emergencyHospitalLimitInr) {
      riskLevel = 'HIGH';
      decision = 'REQUIRE_TRUSTED_CONTACT';
    } else if (amountInr > limits.trustedContactThresholdInr) {
      riskLevel = 'MEDIUM';
      decision = 'EMERGENCY_HOSPITAL_VERIFY';
    } else {
      riskLevel = 'MEDIUM';
      decision = 'EMERGENCY_HOSPITAL_VERIFY';
    }
  } else if (
    riskScore >= 55 ||
    (contactMatch.recipientStatus === 'unknown' &&
      (amountInr > limits.autoSafeSingleLimitInr ||
        extraction.urgency === 'high' ||
        extraction.urgency === 'critical')) ||
    amountInr > limits.trustedContactThresholdInr ||
    cumulativeStats.projectedTotalInr > limits.dailyCumulativeLimitInr
  ) {
    riskLevel = riskScore >= 55 ? 'HIGH' : 'MEDIUM';
    if (
      contactMatch.recipientStatus === 'unknown' &&
      amountInr > limits.trustedContactThresholdInr &&
      (extraction.urgency === 'high' || extraction.urgency === 'critical')
    ) {
      riskLevel = 'HIGH';
    }
    decision = 'REQUIRE_TRUSTED_CONTACT';
  } else if (
    riskScore >= 25 ||
    amountInr > limits.autoSafeSingleLimitInr ||
    isRepeatedCount ||
    isRepeatedSameRecipient ||
    contactMatch.recipientStatus === 'unknown'
  ) {
    riskLevel = 'MEDIUM';
    decision =
      isRepeatedCount || isRepeatedSameRecipient || contactMatch.recipientStatus === 'unknown'
        ? 'REQUIRE_TRUSTED_CONTACT'
        : 'COOL_DOWN_AND_CONFIRM';
  } else {
    riskLevel = 'LOW';
    decision = 'ALLOW_SIMULATED';
  }

  const requiresTrustedContact =
    decision === 'REQUIRE_TRUSTED_CONTACT' ||
    decision === 'BLOCK_SIMULATED_HIGH_RISK' ||
    (decision === 'EMERGENCY_HOSPITAL_VERIFY' &&
      amountInr > limits.trustedContactThresholdInr);

  const canSimulateProceedDirectly = decision === 'ALLOW_SIMULATED' || decision === 'COOL_DOWN_AND_CONFIRM';

  const summaryMessage = buildSummaryMessage(
    decision,
    riskLevel,
    amountInr,
    contactMatch.matchedContact?.name ?? extraction.recipientQuery ?? 'Recipient',
    isEmergencyHospitalPathway,
  );

  const recommendedSteps = buildRecommendedSteps(
    decision,
    isEmergencyHospitalPathway,
    contactMatch.matchedContact,
  );

  return {
    riskLevel,
    riskScore,
    decision,
    matchedContact: contactMatch.matchedContact,
    ambiguousContacts: contactMatch.ambiguousContacts,
    recipientStatus: contactMatch.recipientStatus,
    isEmergencyHospitalPathway,
    requiresTrustedContact,
    canSimulateProceedDirectly,
    cumulativeStats,
    triggeredRules,
    summaryMessage,
    recommendedSteps,
    simulationNotice,
  };
}

function buildSummaryMessage(
  decision: RiskDecision,
  riskLevel: RiskLevel,
  amountInr: number,
  recipientName: string,
  isHospitalEmergency: boolean,
): LocalizedText {
  const amt = formatInr(amountInr);
  switch (decision) {
    case 'ALLOW_SIMULATED':
      return {
        en: `Low risk (${riskLevel}): ${amt} to verified contact "${recipientName}" is within your household safe limit.`,
        hi: `कम जोखिम (${riskLevel}): सत्यापित संपर्क "${recipientName}" को ${amt} भेजना आपकी सुरक्षित सीमा के भीतर है।`,
        hinglish: `Low risk (${riskLevel}): Verified contact "${recipientName}" ko ${amt} bhejna safe limit ke andar hai.`,
      };
    case 'COOL_DOWN_AND_CONFIRM':
      return {
        en: `Medium risk (${riskLevel}): Please pause for 30 seconds and double-check this ${amt} request to "${recipientName}".`,
        hi: `मध्यम जोखिम (${riskLevel}): कृपया 30 सेकंड रुकें और "${recipientName}" को ${amt} भेजने से पहले पुष्टि करें।`,
        hinglish: `Medium risk (${riskLevel}): Kripya 30 seconds ruk kar "${recipientName}" ko ${amt} bhejne ki confirm karein.`,
      };
    case 'EMERGENCY_HOSPITAL_VERIFY':
      return {
        en: `Verified Hospital Emergency Pathway: "${recipientName}" is a preconfigured hospital. Complete the emergency desk checklist${isHospitalEmergency ? ' and notify a trusted contact' : ''}.`,
        hi: `सत्यापित अस्पताल इमरजेंसी प्रक्रिया: "${recipientName}" पूर्व-सत्यापित अस्पताल है। कृपया अस्पताल डेस्क से पुष्टि करें और परिवार के सदस्य को सूचित करें।`,
        hinglish: `Verified Hospital Emergency Pathway: "${recipientName}" verified hospital hai. Hospital billing desk checklist poori karein aur trusted contact ko notify karein.`,
      };
    case 'REQUIRE_TRUSTED_CONTACT':
      return {
        en: `${riskLevel === 'HIGH' ? 'High' : 'Medium'} risk: ${amt} to "${recipientName}" requires Trusted Contact approval before proceeding.`,
        hi: `${riskLevel === 'HIGH' ? 'उच्च' : 'मध्यम'} जोखिम: "${recipientName}" को ${amt} भेजने के लिए विश्वसनीय संपर्क की स्वीकृति आवश्यक है।`,
        hinglish: `${riskLevel === 'HIGH' ? 'High' : 'Medium'} risk: "${recipientName}" ko ${amt} bhejne ke liye Trusted Contact ki approval zaroori hai.`,
      };
    case 'BLOCK_SIMULATED_HIGH_RISK':
      return {
        en: `High Risk Alert: Strong scam or rule-bypass signals detected for ${amt} to "${recipientName}". Do NOT send money; verify with a trusted family member.`,
        hi: `उच्च जोखिम चेतावनी: "${recipientName}" को ${amt} भेजने में धोखाधड़ी के गंभीर संकेत मिले हैं। पैसे न भेजें और परिवार के सदस्य से जांच कराएं।`,
        hinglish: `High Risk Alert: "${recipientName}" ko ${amt} bhejne mein scam ya bypass ke strong signals mile hain. Paise mat bhejein; trusted contact se verify karein.`,
      };
    default:
      return {
        en: 'Clarification needed before completing risk assessment.',
        hi: 'जांच पूरी करने से पहले स्पष्टीकरण आवश्यक है।',
        hinglish: 'Risk check poora karne se pehle clarification chahiye.',
      };
  }
}

function buildRecommendedSteps(
  decision: RiskDecision,
  isHospitalEmergency: boolean,
  matchedContact: Contact | null,
): LocalizedSteps {
  if (decision === 'ALLOW_SIMULATED') {
    return {
      en: [
        'Verify the recipient name one last time',
        'Proceed with simulated safe transaction',
      ],
      hi: [
        'अंतिम बार प्राप्तकर्ता का नाम जांचें',
        'सिमुलेटेड सुरक्षित लेन-देन पूरा करें',
      ],
      hinglish: [
        'Ek baar phir recipient ka naam check karein',
        'Simulated safe transaction proceed karein',
      ],
    };
  }

  if (decision === 'EMERGENCY_HOSPITAL_VERIFY' && isHospitalEmergency) {
    return {
      en: [
        `Call ${matchedContact?.name ?? 'the hospital'} admission/billing desk directly (${matchedContact?.hospitalCode ?? 'Verified Registry'})`,
        'Confirm patient name & UHID/admission number',
        'Send verification request to Trusted Contact for fast-track family co-approval',
      ],
      hi: [
        `${matchedContact?.name ?? 'अस्पताल'} के एडमिशन/बिलिंग डेस्क पर सीधे कॉल करें`,
        'मरीज़ का नाम और एडमिशन नंबर सत्यापित करें',
        'तेज़ पारिवारिक स्वीकृति के लिए विश्वसनीय संपर्क को अनुरोध भेजें',
      ],
      hinglish: [
        `${matchedContact?.name ?? 'Hospital'} ke admission/billing desk par seedhe call karein`,
        'Patient ka naam aur admission number confirm karein',
        'Fast-track co-approval ke liye Trusted Contact ko request bhejein',
      ],
    };
  }

  if (decision === 'BLOCK_SIMULATED_HIGH_RISK') {
    return {
      en: [
        'Stop and hang up the phone call immediately',
        'Never share OTP, PIN, or install screen-sharing apps',
        'Escalate to a Trusted Contact or call 1930 (India Cyber Crime Helpline) in real life',
      ],
      hi: [
        'तुरंत रुकें और फोन कॉल काट दें',
        'कभी OTP, PIN साझा न करें और स्क्रीन-शेयरिंग ऐप इंस्टॉल न करें',
        'परिवार के विश्वसनीय सदस्य से बात करें (वास्तविक जीवन में 1930 पर कॉल करें)',
      ],
      hinglish: [
        'Turant rukein aur phone call disconnect karein',
        'Kabhi OTP, PIN ya screen-sharing app share na karein',
        'Trusted Contact se confirm karein (real life mein 1930 Cyber Helpline par call karein)',
      ],
    };
  }

  if (decision === 'REQUIRE_TRUSTED_CONTACT') {
    return {
      en: [
        'Send this request to your Trusted Contact (Rohan / Priya) for independent verification',
        'Call the person on their previously saved phone number directly',
        'Wait for Trusted Contact approval before taking any action',
      ],
      hi: [
        'स्वतंत्र सत्यापन के लिए विश्वसनीय संपर्क (रोहन / प्रिया) को अनुरोध भेजें',
        'संबंधित व्यक्ति को उनके पुराने सेव किए गए नंबर पर कॉल करें',
        'विश्वसनीय संपर्क की स्वीकृति की प्रतीक्षा करें',
      ],
      hinglish: [
        'Independent verification ke liye Trusted Contact (Rohan / Priya) ko request bhejein',
        'Us vyakti ko unke pehle se saved phone number par call karein',
        'Trusted Contact ki approval ka intezar karein',
      ],
    };
  }

  return {
    en: [
      'Take a 30-second pause to verify the request calmly',
      'Confirm details or ask a family member if unsure',
    ],
    hi: [
      '30 सेकंड रुकें और शांत मन से अनुरोध की जांच करें',
      'संदेह होने पर परिवार के किसी सदस्य से पूछें',
    ],
    hinglish: [
      '30 second ruk kar shanti se details check karein',
      'Koi doubt ho toh family member se pooch lein',
    ],
  };
}
