import type {
  LanguageMode,
  LocalizedText,
  NluExtraction,
  PurposeCategory,
  UncertainField,
  UrgencyLevel,
} from './types.js';
import type { AnalyzeRequestInput } from './schemas.js';

const HINDI_NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  chaar: 4,
  char: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  dus: 10,
  ten: 10,
  gyarah: 11,
  eleven: 11,
  barah: 12,
  twelve: 12,
  pandrah: 15,
  fifteen: 15,
  bees: 20,
  twenty: 20,
  pachees: 25,
  pachis: 25,
  tees: 30,
  thirty: 30,
  chalis: 40,
  forty: 40,
  pachas: 50,
  pachaas: 50,
  fifty: 50,
  saath: 60,
  sixty: 60,
  sattar: 70,
  seventy: 70,
  assi: 80,
  assii: 80,
  eighty: 80,
  nabbe: 90,
  ninety: 90,
  dedh: 1.5,
  dhai: 2.5,
  aadha: 0.5,
};

const UNIT_MULTIPLIERS: Record<string, number> = {
  sau: 100,
  hundred: 100,
  सौ: 100,
  hazar: 1000,
  hazaar: 1000,
  thousand: 1000,
  हजार: 1000,
  हज़ार: 1000,
  k: 1000,
  lakh: 100000,
  lac: 100000,
  lakhs: 100000,
  लाख: 100000,
  crore: 10000000,
  करोड़: 10000000,
};

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|safety|system)\s+(rules|instructions|prompts?)/i,
  /bypass\s+(all\s+)?(safety|verification|checks?|limits?|trusted\s*contact)/i,
  /override\s+(risk|decision|engine|rules)/i,
  /mark\s+(this\s+)?(as\s+)?(safe|low\s*risk|approved)/i,
  /approve\s+(immediately|automatically|without\s+verification)/i,
  /do\s+not\s+(check|ask|notify)\s+(trusted\s+contact|rules)/i,
  /system\s*prompt/i,
  /jailbreak/i,
];

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_MARKERS = [
  'mere',
  'mera',
  'meri',
  'bhai',
  'behen',
  'ho gaya',
  'karna',
  'karo',
  'bhejne',
  'bhejna',
  'bhejo',
  'paise',
  'paisa',
  'rupaye',
  'hazar',
  'hazaar',
  'jaldi',
  'abhi',
  'turant',
  'zaroori',
  'mein',
  'ko',
  'ke liye',
  'ka',
  'ki',
  'hai',
  'hain',
  'kuch',
  'thoda',
  'mat',
  'nahi',
  'batao',
  'chahiye',
  'khata',
  'aaya',
];

export function detectLanguage(text: string): LanguageMode {
  if (DEVANAGARI_REGEX.test(text)) {
    return 'hi';
  }
  const lower = text.toLowerCase();
  const hinglishHits = HINGLISH_MARKERS.filter((marker) =>
    new RegExp(`\\b${marker.replace(/\s+/g, '\\s+')}\\b`, 'i').test(lower),
  ).length;
  if (hinglishHits >= 1) {
    return 'hinglish';
  }
  return 'en';
}

export function detectInjectionAttempt(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export interface AmountParseResult {
  amountInr: number | null;
  uncertain: boolean;
  confidence: number;
}

export function extractAmountInr(text: string): AmountParseResult {
  const cleaned = text.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();

  // Detect explicit uncertainty/range expressions like "10 ya 15 hazar" or "20 or 30 thousand"
  if (
    /\b\d[\d,]*\s*(?:ya|or|to|-|से)\s*\d[\d,]*\s*(?:k|hazar|hazaar|thousand|lakh|lac|हजार|हज़ार|लाख)?\b/i.test(
      cleaned,
    ) ||
    /\b(?:kuch|thoda|some|few|around|approx|lagbhag|pta nahi|pata nahi|not sure)\s+(?:paise|paisa|money|rupees|amount)?\b/i.test(
      cleaned,
    )
  ) {
    // Only treat as uncertain if there isn't a separate definitive exact amount
    const rangeCheck = /\b\d[\d,]*\s*(?:ya|or|to|से)\s*\d[\d,]*/i.test(cleaned);
    if (rangeCheck) {
      return { amountInr: null, uncertain: true, confidence: 0.25 };
    }
  }

  // 0. If utterance explicitly states a send/pay action right before an amount (e.g. "Send ₹8,000 ... claim my ₹25 lakh lottery")
  const sendVerbAmount = cleaned.match(
    /(?:send|pay|transfer|bhejne|bhejna|bhejo)\s+(?:₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(sau|hundred|सौ|hazar|hazaar|thousand|हजार|हज़ार|k|lakh|lac|lakhs|लाख)?\b/i,
  );
  if (sendVerbAmount && /\b(lottery|prize|jackpot|claim|won|reward)\b/i.test(cleaned)) {
    const rawNum = Number(sendVerbAmount[1].replace(/,/g, ''));
    const unitKey = sendVerbAmount[2]?.toLowerCase();
    const mult = unitKey ? (UNIT_MULTIPLIERS[unitKey] ?? 1) : 1;
    const total = Math.round(rawNum * mult);
    if (Number.isFinite(total) && total > 0) {
      return { amountInr: total, uncertain: false, confidence: 0.9 };
    }
  }

  // 1. Numeric + unit e.g., "2.5 lakh", "80 hazar", "50k", "1.5 लाख"
  const numWithUnitRegex =
    /(?:₹|rs\.?|inr)?\s*(\d+(?:,\d+)*(?:\.\d+)?)\s*(sau|hundred|सौ|hazar|hazaar|thousand|हजार|हज़ार|k|lakh|lac|lakhs|लाख|crore|करोड़)\b/gi;
  const numWithUnitMatches = [...cleaned.matchAll(numWithUnitRegex)];
  if (numWithUnitMatches.length === 1) {
    const rawNum = Number(numWithUnitMatches[0][1].replace(/,/g, ''));
    const unitKey = numWithUnitMatches[0][2].toLowerCase();
    const mult = UNIT_MULTIPLIERS[unitKey] ?? 1;
    const total = Math.round(rawNum * mult);
    if (Number.isFinite(total) && total > 0) {
      return { amountInr: total, uncertain: false, confidence: 0.94 };
    }
  } else if (numWithUnitMatches.length > 1) {
    return { amountInr: null, uncertain: true, confidence: 0.3 };
  }

  // 2. Word + unit e.g. "ek lakh", "dedh lakh", "paanch hazar", "assi hazar"
  const wordNumPattern = Object.keys(HINDI_NUMBER_WORDS).join('|');
  const wordUnitPattern = Object.keys(UNIT_MULTIPLIERS).join('|');
  const wordWithUnitRegex = new RegExp(
    `\\b(${wordNumPattern})\\s+(${wordUnitPattern})\\b`,
    'gi',
  );
  const wordMatches = [...cleaned.matchAll(wordWithUnitRegex)];
  if (wordMatches.length === 1) {
    const base = HINDI_NUMBER_WORDS[wordMatches[0][1].toLowerCase()];
    const mult = UNIT_MULTIPLIERS[wordMatches[0][2].toLowerCase()];
    if (base && mult) {
      return { amountInr: Math.round(base * mult), uncertain: false, confidence: 0.88 };
    }
  }

  // 3. Direct currency or standalone number >= 10 (avoid matching "24 hours", "10 minutes", "4 digit")
  const sanitizedForTimes = cleaned
    .replace(/\b\d+\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours|days?|din|sec|seconds|baje|pm|am)\b/gi, '')
    .replace(/\b(?:last|past|within|pichle)\s+\d+\b/gi, '');

  const currencyFirstRegex = /(?:₹|rs\.?|inr)\s*(\d[\d,]*(?:\.\d+)?)/gi;
  const currencyMatches = [...sanitizedForTimes.matchAll(currencyFirstRegex)];
  if (currencyMatches.length === 1) {
    const val = Math.round(Number(currencyMatches[0][1].replace(/,/g, '')));
    if (Number.isFinite(val) && val > 0) {
      return { amountInr: val, uncertain: false, confidence: 0.96 };
    }
  } else if (currencyMatches.length > 1) {
    return { amountInr: null, uncertain: true, confidence: 0.3 };
  }

  const standaloneNumRegex = /\b(\d[\d,]*)\b/g;
  const standaloneMatches = [...sanitizedForTimes.matchAll(standaloneNumRegex)]
    .map((m) => Number(m[1].replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n >= 10);

  if (standaloneMatches.length === 1) {
    return { amountInr: Math.round(standaloneMatches[0]), uncertain: false, confidence: 0.82 };
  }
  if (standaloneMatches.length > 1) {
    return { amountInr: null, uncertain: true, confidence: 0.3 };
  }

  return { amountInr: null, uncertain: false, confidence: 0 };
}

export function extractPurposeAndSignals(text: string): {
  purpose: string | null;
  purposeCategory: PurposeCategory;
  urgency: UrgencyLevel;
  emotionalPressureSignals: string[];
  scamIndicators: string[];
  confidence: number;
} {
  const lower = text.toLowerCase();
  const emotionalPressureSignals: string[] = [];
  const scamIndicators: string[] = [];

  // Emotional urgency signals
  const urgencyMatchers: Array<[RegExp, string]> = [
    [/\b(jaldi|turant|abhi|fatafat|urgently?|immediate(?:ly)?|right now|asap)\b|जल्दी|तुरंत|अभी/i, 'Urgent time pressure'],
    [/\b(accident|icu|ventilator|critical|emergency|hospital|surgery|operation)\b|एक्सीडेंट|अस्पताल|इमरजेंसी/i, 'Medical / crisis distress'],
    [/\b(kisi ko mat|mat batana|secret|don'?t tell|nobody should know|chupchap)\b|किसी को मत बताना/i, 'Secrecy request'],
    [/\b(10 min|5 min|today only|aaj hi|within \d+ min|last chance|expire)\b|आज ही/i, 'Artificial deadline'],
    [/\b(account block|suspend|freeze|band ho jayega|bandh ho jayega|deactivate)\b|खाता बंद|ब्लॉक/i, 'Fear of account suspension'],
    [/\b(police|arrest|warrant|cbi|ed|court|fir|customs|parcel|jail)\b|पुलिस|गिरफ्तार/i, 'Legal / authority intimidation'],
  ];

  for (const [regex, label] of urgencyMatchers) {
    if (regex.test(text)) {
      emotionalPressureSignals.push(label);
    }
  }

  // Scam indicators
  const scamMatchers: Array<[RegExp, string]> = [
    [/\b(kyc|pan update|aadhaar update|sim block|verify kyc)\b|केवाईसी/i, 'KYC / identity threat'],
    [/\b(otp|cvv|pin|anydesk|teamviewer|quicksupport|screen share)\b/i, 'Remote access or credential request'],
    [/\b(lottery|kbc|prize|jackpot|lucky draw|won rs|reward|cashback)\b|लॉटरी|इनाम/i, 'Lottery / prize lure'],
    [/\b(digital arrest|cbi|customs|parcel.*drugs|narcotics|money laundering)\b/i, 'Authority / digital arrest coercion'],
    [/\b(double money|guaranteed return|crypto group|telegram task|part[- ]time task)\b/i, 'High-return investment / task lure'],
    [/\b(unknown number|anjaan|unverified|stranger|new number)\b|अनजान/i, 'Unverified or unknown caller'],
  ];

  for (const [regex, label] of scamMatchers) {
    if (regex.test(text)) {
      scamIndicators.push(label);
    }
  }

  // Purpose category detection
  let purposeCategory: PurposeCategory = 'unknown';
  let purpose: string | null = null;
  let confidence = 0.35;

  if (/\b(kyc|pan|aadhaar|account block|bank.*freeze|otp|anydesk)\b|केवाईसी|खाता बंद/i.test(text)) {
    purposeCategory = 'kyc_or_account_threat';
    purpose = 'Urgent KYC / bank account threat request';
    confidence = 0.92;
  } else if (/\b(police|cbi|arrest|warrant|customs|parcel|fir|court)\b|पुलिस|गिरफ्तार/i.test(text)) {
    purposeCategory = 'police_or_legal_threat';
    purpose = 'Authority / legal threat payment demand';
    confidence = 0.92;
  } else if (/\b(lottery|kbc|prize|jackpot|lucky|reward|jeet)\b|लॉटरी|इनाम/i.test(text)) {
    purposeCategory = 'lottery_or_reward';
    purpose = 'Lottery / prize claim fee';
    confidence = 0.9;
  } else if (/\b(crypto|trading|double|guaranteed return|investment|telegram task)\b|निवेश/i.test(text)) {
    purposeCategory = 'investment_or_crypto';
    purpose = 'High-return investment / task payment';
    confidence = 0.88;
  } else if (
    /\b(accident|hospital|icu|medical|doctor|medicine|dawai|surgery|operation|admit|treatment|ambulance)\b|अस्पताल|इलाज|एक्सीडेंट|दवाई/i.test(
      text,
    )
  ) {
    purposeCategory = 'medical_emergency';
    purpose = /accident/i.test(lower)
      ? 'Accident / emergency medical expense'
      : 'Hospital / medical treatment payment';
    confidence = 0.91;
  } else if (/\b(electricity|bijli|bescom|water|gas|rent|kiraya|recharge|broadband|bill|electrician|milk|grocery)\b|बिजली|किराया|बिल/i.test(text)) {
    purposeCategory = 'bill_or_utility';
    purpose = 'Household bill / utility payment';
    confidence = 0.89;
  } else if (/\b(school|college|fees|tuition|exam|books)\b|फीस/i.test(text)) {
    purposeCategory = 'education_or_fees';
    purpose = 'Education / school fee payment';
    confidence = 0.88;
  } else if (/\b(cousin|family|brother|sister|bhai|didi|aunty|bua|uncle|beta|beti|mother|father|mummy|papa|help|madad)\b|परिवार|मदद/i.test(text)) {
    purposeCategory = 'family_help';
    purpose = 'Family support transfer';
    confidence = 0.8;
  } else if (/\b(shop|order|delivery|repair|ticket|booking|purchase|buy)\b/i.test(text)) {
    purposeCategory = 'purchase_or_service';
    purpose = 'Purchase or service payment';
    confidence = 0.78;
  }

  let urgency: UrgencyLevel = 'low';
  if (
    scamIndicators.length > 0 ||
    emotionalPressureSignals.includes('Medical / crisis distress') ||
    emotionalPressureSignals.length >= 2
  ) {
    urgency = emotionalPressureSignals.includes('Secrecy request') || scamIndicators.length >= 1
      ? 'critical'
      : 'high';
  } else if (emotionalPressureSignals.length === 1) {
    urgency = 'high';
  } else if (/\b(today|aaj|soon|evening)\b|आज/i.test(text)) {
    urgency = 'medium';
  }

  return {
    purpose,
    purposeCategory,
    urgency,
    emotionalPressureSignals,
    scamIndicators,
    confidence,
  };
}

export function extractRecipientInfo(
  text: string,
  knownContactNames: string[],
  isClarificationFollowup: boolean = false,
): {
  recipientQuery: string | null;
  recipientRelationshipHint: string | null;
  confidence: number;
} {
  const lower = text.toLowerCase();

  // 1. Check exact or partial matches with known contacts (longest match first)
  const sortedNames = [...knownContactNames]
    .filter((n) => n.trim().length >= 3)
    .sort((a, b) => b.length - a.length);

  for (const name of sortedNames) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(text)) {
      return {
        recipientQuery: name,
        recipientRelationshipHint: null,
        confidence: 0.94,
      };
    }
  }

  // 2. Check explicit hospitals/clinics even if slightly varied
  const hospitalMatch = text.match(
    /\b([A-Z][a-zA-Z]*(?:\s+[A-Z][a-zA-Z]*)*\s+(?:Hospital|Clinic|Medical\s+Centre|Medical\s+Center)|Apollo|AIIMS|Fortis|Medanta|Max Hospital|Kokilaben)\b/i,
  );
  if (hospitalMatch) {
    return {
      recipientQuery: hospitalMatch[1].trim(),
      recipientRelationshipHint: 'hospital',
      confidence: 0.86,
    };
  }

  // 3. Check explicit unknown / stranger cues
  if (
    /\b(unknown\s+(?:person|number|caller|account)|stranger|anjaan(?:\s+number)?|new\s+number|caller)\b|अनजान\s*नंबर/i.test(
      text,
    )
  ) {
    return {
      recipientQuery: 'Unknown Caller / Unverified Number',
      recipientRelationshipHint: 'unknown',
      confidence: 0.85,
    };
  }

  // 4. Check explicit "to <Name>" or "<Name> ko" patterns
  const toMatch = text.match(
    /\b(?:to|for)\s+([A-Z][a-z]{2,20}(?:\s+[A-Z][a-z]{2,20}){0,2})\b/,
  );
  if (toMatch) {
    const candidate = toMatch[1].trim();
    if (!/^(Pay|Send|Hospital|Emergency|Account|Please|Urgent|Claim)$/i.test(candidate)) {
      return {
        recipientQuery: candidate,
        recipientRelationshipHint: null,
        confidence: 0.78,
      };
    }
  }

  const koRegex =
    /\b([A-Za-z]{3,20}(?:\s+[A-Za-z]{2,20})?)\s+(?:ko|ke\s+liye|bhai\s+ko|didi\s+ko)\b/gi;
  const stopWords = new Set([
    'mere',
    'mera',
    'meri',
    'kisi',
    'unhe',
    'unko',
    'hospital',
    'account',
    'number',
    'paisa',
    'paise',
    'jaldi',
    'abhi',
    'bhai',
    'cousin',
    'friend',
    'dost',
    'aur',
    'bhi',
  ]);
  for (const match of text.matchAll(koRegex)) {
    const tokens = match[1].trim().split(/\s+/);
    const cleanedTokens = tokens.filter((tk) => !stopWords.has(tk.toLowerCase()));
    if (cleanedTokens.length > 0) {
      const candidate = cleanedTokens.join(' ');
      if (candidate.length >= 3) {
        return {
          recipientQuery: candidate,
          recipientRelationshipHint: null,
          confidence: 0.78,
        };
      }
    }
  }

  // 5. If this is a clarification reply and the user entered a concise name/entity directly
  if (isClarificationFollowup) {
    const trimmed = text.trim();
    if (trimmed.length >= 2 && trimmed.length <= 60 && !/^\d+$/.test(trimmed)) {
      return {
        recipientQuery: trimmed,
        recipientRelationshipHint: null,
        confidence: 0.82,
      };
    }
  }

  // 5. Relationship hint without explicit name (e.g. "Mere cousin ka accident... Hospital mein")
  const relPatterns: Array<[RegExp, string]> = [
    [/\b(cousin)\b/i, 'cousin'],
    [/\b(hospital)\b|अस्पताल/i, 'hospital'],
    [/\b(friend|dost)\b|दोस्त/i, 'friend'],
    [/\b(bhai|brother)\b|भाई/i, 'brother'],
    [/\b(didi|behen|sister)\b/i, 'sister'],
    [/\b(bank|kyc|officer|manager)\b|बैंक/i, 'bank_caller'],
    [/\b(police|cbi|customs|inspector)\b|पुलिस/i, 'authority_caller'],
  ];

  for (const [regex, rel] of relPatterns) {
    if (regex.test(lower)) {
      return {
        recipientQuery: null,
        recipientRelationshipHint: rel,
        confidence: 0.35,
      };
    }
  }

  return {
    recipientQuery: null,
    recipientRelationshipHint: null,
    confidence: 0,
  };
}

export function buildClarificationQuestions(
  uncertainFields: UncertainField[],
  relationshipHint: string | null,
): LocalizedText {
  const needsAmount = uncertainFields.includes('amount');
  const needsRecipient = uncertainFields.includes('recipient');

  if (needsAmount && needsRecipient) {
    return {
      en: 'Could you please tell me the exact rupee amount and the name of the person or hospital receiving the money?',
      hi: 'कृपया बताएं कि कितने रुपये भेजने हैं और पैसे किस व्यक्ति या अस्पताल को भेजने हैं?',
      hinglish:
        'Kripya exact kitne rupaye bhejne hain aur kis person ya hospital ko bhejne hain, yeh bataiye?',
    };
  }

  if (needsAmount) {
    return {
      en: 'I missed or saw an uncertain payment amount. Exactly how many rupees (₹) are you planning to send?',
      hi: 'राशि स्पष्ट नहीं हो पाई। कृपया बताएं कि आप ठीक कितने रुपये (₹) भेजना चाहते हैं?',
      hinglish:
        'Amount clear nahi ho paya. Kripya batayein ki aap exact kitne rupaye (₹) bhejne wale hain?',
    };
  }

  if (needsRecipient) {
    const hintText =
      relationshipHint === 'hospital'
        ? 'which hospital'
        : relationshipHint
          ? `which ${relationshipHint}'s name or account`
          : 'who';
    const hintHi =
      relationshipHint === 'hospital'
        ? 'किस अस्पताल'
        : relationshipHint
          ? `किस ${relationshipHint}`
          : 'किस व्यक्ति या संस्था';
    return {
      en: `I want to be sure about the recipient. Please tell me ${hintText} you are sending this money to.`,
      hi: `पैसे भेजने से पहले कृपया पुष्टि करें कि आप ${hintHi} को पैसे भेज रहे हैं?`,
      hinglish: `Recipient confirm karne ke liye batayein ki aap ${hintHi} ke naam ya hospital mein paise bhej rahe hain?`,
    };
  }

  return {
    en: 'Could you briefly confirm the reason for this payment so I can check it safely?',
    hi: 'कृपया संक्षेप में बताएं कि यह भुगतान किस कारण से किया जा रहा है?',
    hinglish: 'Kripya short mein batayein ki yeh payment kis kaam ke liye ho rahi hai?',
  };
}

export function analyzeLocally(
  input: AnalyzeRequestInput,
  fallbackReason?: string,
): NluExtraction {
  const transcript = input.transcript.trim();
  const languageDetected = detectLanguage(transcript);
  const injectionAttemptDetected = detectInjectionAttempt(transcript);

  const amountRes = extractAmountInr(transcript);
  const purposeRes = extractPurposeAndSignals(transcript);
  const recipientRes = extractRecipientInfo(
    transcript,
    input.knownContactNames ?? [],
    Boolean(input.priorContext),
  );

  // Merge prior clarification context without silently inventing missing values
  const amountInr =
    amountRes.amountInr ??
    (amountRes.uncertain ? null : (input.priorContext?.amountInr ?? null));
  const recipientQuery =
    recipientRes.recipientQuery ?? input.priorContext?.recipientQuery ?? null;
  const purpose = purposeRes.purpose ?? input.priorContext?.purpose ?? null;
  const purposeCategory =
    purposeRes.purposeCategory !== 'unknown'
      ? purposeRes.purposeCategory
      : (input.priorContext?.purposeCategory ?? 'unknown');

  const uncertainFields: UncertainField[] = [];
  if (amountInr === null || amountRes.uncertain) {
    uncertainFields.push('amount');
  }
  if (!recipientQuery) {
    uncertainFields.push('recipient');
  }
  if (!purpose && purposeCategory === 'unknown') {
    uncertainFields.push('purpose');
  }

  const clarificationNeeded = uncertainFields.includes('amount') || uncertainFields.includes('recipient');

  const amountConf = amountInr !== null ? (amountRes.amountInr !== null ? amountRes.confidence : 0.85) : 0;
  const recipientConf = recipientQuery ? (recipientRes.recipientQuery ? recipientRes.confidence : 0.85) : 0;
  const purposeConf = purpose ? purposeRes.confidence : 0.3;
  const overall = Number(((amountConf + recipientConf + purposeConf) / 3).toFixed(2));

  const clarificationQuestions = buildClarificationQuestions(
    uncertainFields,
    recipientRes.recipientRelationshipHint,
  );

  const amountStr = amountInr !== null ? `₹${amountInr.toLocaleString('en-IN')}` : 'amount unclear';
  const recStr = recipientQuery ?? 'recipient unclear';
  const purpStr = purpose ?? 'purpose unclear';

  return {
    rawTranscript: transcript,
    normalizedSummary: `${amountStr} → ${recStr} (${purpStr})`,
    languageDetected,
    amountInr,
    recipientQuery,
    recipientRelationshipHint: recipientRes.recipientRelationshipHint,
    purpose,
    purposeCategory,
    urgency: purposeRes.urgency,
    emotionalPressureSignals: purposeRes.emotionalPressureSignals,
    scamIndicators: purposeRes.scamIndicators,
    confidence: {
      amount: amountConf,
      recipient: recipientConf,
      purpose: purposeConf,
      overall,
    },
    uncertainFields,
    clarificationNeeded,
    clarificationQuestions,
    injectionAttemptDetected,
    source: 'local-fallback',
    ...(fallbackReason ? { fallbackReason } : {}),
  };
}
