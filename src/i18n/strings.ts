import type { LanguageMode } from '../../shared/types.js';

export interface UiStrings {
  appName: string;
  tagline: string;
  simulationBanner: string;
  tabs: {
    assistant: string;
    trusted: string;
    activity: string;
    settings: string;
  };
  voice: {
    speakNow: string;
    listening: string;
    stopListening: string;
    voiceReadAloudOn: string;
    voiceReadAloudOff: string;
    replayVoice: string;
    transcriptLabel: string;
    transcriptPlaceholder: string;
    checkSafetyBtn: string;
    checkingBtn: string;
    clearBtn: string;
    samplesLabel: string;
  };
  stages: {
    clarifyTitle: string;
    submitClarification: string;
    confirmTitle: string;
    confirmSubtitle: string;
    amountLabel: string;
    recipientLabel: string;
    purposeLabel: string;
    urgencyLabel: string;
    confirmAndAssess: string;
    editTranscript: string;
    riskTitle: string;
    rulesHeading: string;
    nextStepsHeading: string;
    cumulative24h: string;
    simulateSafePay: string;
    sendToTrustedContact: string;
    cancelStaySafe: string;
    startNewCheck: string;
    hospitalChecklistTitle: string;
  };
  trusted: {
    title: string;
    subtitle: string;
    pendingEmpty: string;
    approveBtn: string;
    rejectBtn: string;
    notePlaceholder: string;
    reviewerLabel: string;
    historyHeading: string;
  };
  activity: {
    title: string;
    subtitle: string;
    empty: string;
    clearBtn: string;
    dailyTotal: string;
    pendingCount: string;
    blockedCount: string;
  };
  settings: {
    title: string;
    subtitle: string;
    limitsTitle: string;
    contactsTitle: string;
    addContactTitle: string;
    resetDefaults: string;
    saveLimits: string;
  };
}

export const UI_STRINGS: Record<LanguageMode, UiStrings> = {
  en: {
    appName: 'SafeDecision',
    tagline: 'Voice-First Financial Safety for Indian Families',
    simulationBanner:
      'SIMULATION PROTOTYPE — No real bank account, UPI, or money transfer is connected.',
    tabs: {
      assistant: 'Check Payment',
      trusted: 'Trusted Contact',
      activity: 'Activity',
      settings: 'Family & Limits',
    },
    voice: {
      speakNow: 'Tap & Speak Your Situation',
      listening: 'Listening… Tap to Stop',
      stopListening: 'Stop Listening',
      voiceReadAloudOn: 'Voice Reply On',
      voiceReadAloudOff: 'Voice Reply Muted',
      replayVoice: 'Read Aloud',
      transcriptLabel: 'What you said (editable before checking)',
      transcriptPlaceholder:
        'Speak or type here, e.g. "My cousin had an accident. Need to send ₹80,000 urgently."',
      checkSafetyBtn: 'Check Payment Safety',
      checkingBtn: 'Checking Safety…',
      clearBtn: 'Clear',
      samplesLabel: 'Try an example:',
    },
    stages: {
      clarifyTitle: 'Quick Clarification Needed',
      submitClarification: 'Update & Continue',
      confirmTitle: 'Confirm What We Understood',
      confirmSubtitle:
        'Please verify or edit these extracted details before we run the safety check.',
      amountLabel: 'Amount (₹ INR)',
      recipientLabel: 'Recipient / Institution',
      purposeLabel: 'Purpose',
      urgencyLabel: 'Urgency',
      confirmAndAssess: 'Confirm & Run Safety Check',
      editTranscript: 'Back to Transcript',
      riskTitle: 'Safety Assessment Result',
      rulesHeading: 'Why This Was Flagged',
      nextStepsHeading: 'Recommended Next Steps',
      cumulative24h: 'Last 24h Activity',
      simulateSafePay: 'Complete Simulated Payment',
      sendToTrustedContact: 'Send to Trusted Contact for Verification',
      cancelStaySafe: 'Cancel & Stay Safe',
      startNewCheck: 'Check Another Request',
      hospitalChecklistTitle: 'Emergency Hospital Verification Checklist (Simulated)',
    },
    trusted: {
      title: 'Trusted Contact Verification Desk',
      subtitle:
        'Independent family approval view. Review high-risk or high-value requests before any simulated decision.',
      pendingEmpty: 'No pending verification requests right now.',
      approveBtn: 'Approve (Simulated)',
      rejectBtn: 'Reject / Block (Simulated)',
      notePlaceholder: 'Add verification note (e.g., Called cousin & hospital directly)',
      reviewerLabel: 'Reviewing as Trusted Contact',
      historyHeading: 'Reviewed Requests',
    },
    activity: {
      title: 'Persistent Activity History',
      subtitle: 'All evaluated checks and family approvals are saved across browser refreshes.',
      empty: 'No checks recorded yet. Speak or try a sample request on the Check Payment tab.',
      clearBtn: 'Reset History',
      dailyTotal: '24h Total (Simulated)',
      pendingCount: 'Pending Verification',
      blockedCount: 'Blocked / Rejected',
    },
    settings: {
      title: 'Family Contacts, Hospitals & Safety Limits',
      subtitle: 'Manage verified family members, emergency hospitals, and household rules.',
      limitsTitle: 'Household Safety Rules (Deterministic)',
      contactsTitle: 'Verified Contacts & Preconfigured Hospitals',
      addContactTitle: 'Add Family Contact or Hospital',
      resetDefaults: 'Reset Defaults',
      saveLimits: 'Save Limits',
    },
  },
  hi: {
    appName: 'SafeDecision',
    tagline: 'भारतीय परिवारों के लिए आवाज़-आधारित वित्तीय सुरक्षा सहायक',
    simulationBanner:
      'सिमुलेशन प्रोटोटाइप — इसमें कोई असली बैंक खाता, UPI या पैसों का लेन-देन नहीं जुड़ा है।',
    tabs: {
      assistant: 'भुगतान जांचें',
      trusted: 'विश्वसनीय संपर्क',
      activity: 'गतिविधि इतिहास',
      settings: 'परिवार व सीमाएं',
    },
    voice: {
      speakNow: 'दबाएं और अपनी बात बोलें',
      listening: 'सुन रहे हैं… रोकने के लिए दबाएं',
      stopListening: 'सुनना रोकें',
      voiceReadAloudOn: 'आवाज़ जवाब चालू',
      voiceReadAloudOff: 'आवाज़ बंद (म्यूट)',
      replayVoice: 'सुनें',
      transcriptLabel: 'आपका संदेश (जांच से पहले सुधार सकते हैं)',
      transcriptPlaceholder:
        'यहाँ बोलें या टाइप करें, जैसे: "मेरे कज़िन का एक्सीडेंट हो गया है। ₹80,000 भेजने हैं।"',
      checkSafetyBtn: 'सुरक्षा जांच करें',
      checkingBtn: 'जांच हो रही है…',
      clearBtn: 'साफ़ करें',
      samplesLabel: 'उदाहरण आज़माएं:',
    },
    stages: {
      clarifyTitle: 'थोड़ी और जानकारी चाहिए',
      submitClarification: 'अपडेट करें और आगे बढ़ें',
      confirmTitle: 'कृपया विवरण की पुष्टि करें',
      confirmSubtitle: 'सुरक्षा निर्णय से पहले इन विवरणों की जांच या सुधार करें।',
      amountLabel: 'राशि (₹ रुपये)',
      recipientLabel: 'प्राप्तकर्ता / संस्था',
      purposeLabel: 'उद्देश्य / कारण',
      urgencyLabel: 'तात्कालिकता',
      confirmAndAssess: 'पुष्टि करें और सुरक्षा जांचें',
      editTranscript: 'संदेश बदलें',
      riskTitle: 'सुरक्षा जांच का परिणाम',
      rulesHeading: 'यह चेतावनी क्यों दी गई',
      nextStepsHeading: 'आगे क्या करें',
      cumulative24h: 'पिछले 24 घंटे की गतिविधि',
      simulateSafePay: 'सिमुलेटेड भुगतान पूरा करें',
      sendToTrustedContact: 'सत्यापन के लिए विश्वसनीय संपर्क को भेजें',
      cancelStaySafe: 'रद्द करें और सुरक्षित रहें',
      startNewCheck: 'नया अनुरोध जांचें',
      hospitalChecklistTitle: 'आपातकालीन अस्पताल सत्यापन सूची (सिमुलेटेड)',
    },
    trusted: {
      title: 'विश्वसनीय संपर्क सत्यापन डेस्क',
      subtitle: 'स्वतंत्र पारिवारिक स्वीकृति पृष्ठ। किसी भी निर्णय से पहले अनुरोध की जांच करें।',
      pendingEmpty: 'अभी कोई लंबित सत्यापन अनुरोध नहीं है।',
      approveBtn: 'स्वीकृत करें (सिमुलेटेड)',
      rejectBtn: 'अस्वीकार / ब्लॉक करें (सिमुलेटेड)',
      notePlaceholder: 'सत्यापन टिप्पणी लिखें (जैसे: अस्पताल और कज़िन से बात कर ली)',
      reviewerLabel: 'समीक्षक विश्वसनीय संपर्क',
      historyHeading: 'समीक्षित अनुरोध',
    },
    activity: {
      title: 'स्थायी गतिविधि इतिहास',
      subtitle: 'सभी सुरक्षा जांच और पारिवारिक स्वीकृतियां ब्राउज़र रीफ्रेश के बाद भी सुरक्षित रहती हैं।',
      empty: 'अभी तक कोई जांच दर्ज नहीं है।',
      clearBtn: 'इतिहास रीसेट करें',
      dailyTotal: '24 घंटे कुल (सिमुलेटेड)',
      pendingCount: 'लंबित सत्यापन',
      blockedCount: 'रोके गए / अस्वीकृत',
    },
    settings: {
      title: 'परिवार संपर्क, अस्पताल और सुरक्षा सीमाएं',
      subtitle: 'सत्यापित परिवार के सदस्यों, अस्पतालों और सुरक्षा नियमों को प्रबंधित करें।',
      limitsTitle: 'पारिवारिक सुरक्षा नियम (निश्चित नियम इंजन)',
      contactsTitle: 'सत्यापित संपर्क एवं पूर्व-सत्यापित अस्पताल',
      addContactTitle: 'नया संपर्क या अस्पताल जोड़ें',
      resetDefaults: 'डिफ़ॉल्ट रीसेट करें',
      saveLimits: 'सीमाएं सहेजें',
    },
  },
  hinglish: {
    appName: 'SafeDecision',
    tagline: 'Indian Families ke liye Voice-First Financial Safety Assistant',
    simulationBanner:
      'SIMULATION PROTOTYPE — Koi real bank account, UPI ya asli paisa transfer connected nahi hai.',
    tabs: {
      assistant: 'Check Payment',
      trusted: 'Trusted Contact',
      activity: 'Activity',
      settings: 'Family & Limits',
    },
    voice: {
      speakNow: 'Mic Dabayein aur Bolein',
      listening: 'Sun rahe hain… Rokne ke liye tap karein',
      stopListening: 'Stop Listening',
      voiceReadAloudOn: 'Voice Reply On',
      voiceReadAloudOff: 'Voice Muted',
      replayVoice: 'Dobara Sunein',
      transcriptLabel: 'Aapne jo kaha (check se pehle edit kar sakte hain)',
      transcriptPlaceholder:
        'Yahan bolein ya type karein, jaise: "Mere cousin ka accident ho gaya hai. Hospital mein ₹80,000 bhejne hain."',
      checkSafetyBtn: 'Payment Safety Check Karein',
      checkingBtn: 'Check ho raha hai…',
      clearBtn: 'Clear',
      samplesLabel: 'Sample try karein:',
    },
    stages: {
      clarifyTitle: 'Ek Chhoti Clarification Chahiye',
      submitClarification: 'Update Karein & Aage Badhein',
      confirmTitle: 'Details Confirm Karein',
      confirmSubtitle:
        'Final risk decision se pehle check kar lein ki amount aur recipient sahi hain.',
      amountLabel: 'Amount (₹ Rupees)',
      recipientLabel: 'Recipient / Hospital',
      purposeLabel: 'Purpose / Kaaran',
      urgencyLabel: 'Urgency',
      confirmAndAssess: 'Confirm & Safety Check Karein',
      editTranscript: 'Transcript Edit Karein',
      riskTitle: 'Safety Assessment Result',
      rulesHeading: 'Yeh Flag Kyun Hua',
      nextStepsHeading: 'Agla Sahi Kadam',
      cumulative24h: 'Pichle 24 Ghante ki Activity',
      simulateSafePay: 'Simulated Payment Complete Karein',
      sendToTrustedContact: 'Trusted Contact ko Verify karne Bhejein',
      cancelStaySafe: 'Cancel Karein & Safe Rahein',
      startNewCheck: 'Naya Request Check Karein',
      hospitalChecklistTitle: 'Emergency Hospital Verification Checklist (Simulated)',
    },
    trusted: {
      title: 'Trusted Contact Verification Desk',
      subtitle:
        'Family approver screen. Risky ya bade amount ke requests ko independent verify karein.',
      pendingEmpty: 'Abhi koi pending verification request nahi hai.',
      approveBtn: 'Approve Karein (Simulated)',
      rejectBtn: 'Reject / Block Karein (Simulated)',
      notePlaceholder: 'Verification note likhein (e.g., Cousin aur hospital se call par confirm kiya)',
      reviewerLabel: 'Reviewing as Trusted Contact',
      historyHeading: 'Reviewed Requests',
    },
    activity: {
      title: 'Persistent Activity History',
      subtitle: 'Saare safety checks aur approvals browser refresh ke baad bhi saved rehte hain.',
      empty: 'Abhi tak koi check record nahi hua hai.',
      clearBtn: 'History Reset Karein',
      dailyTotal: '24h Total (Simulated)',
      pendingCount: 'Pending Verification',
      blockedCount: 'Blocked / Rejected',
    },
    settings: {
      title: 'Family Contacts, Hospitals & Safety Limits',
      subtitle: 'Verified family members, emergency hospitals aur household limits manage karein.',
      limitsTitle: 'Household Safety Rules (Deterministic Engine)',
      contactsTitle: 'Verified Contacts & Preconfigured Hospitals',
      addContactTitle: 'Naya Family Contact ya Hospital Add Karein',
      resetDefaults: 'Reset Defaults',
      saveLimits: 'Limits Save Karein',
    },
  },
};
