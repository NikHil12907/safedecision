import type { LanguageMode } from '../../../shared/types.js';

export type SpeechErrorKind =
  | 'unsupported_browser'
  | 'permission_denied'
  | 'no_speech_silence'
  | 'low_audio_confidence'
  | 'audio_capture_error'
  | 'network_error'
  | 'aborted';

export interface SpeechResultEvent {
  transcript: string;
  isFinal: boolean;
  confidence: number;
}

export interface SpeechRecognitionCallbacks {
  onInterim?: (transcript: string) => void;
  onFinal: (event: SpeechResultEvent) => void;
  onError: (kind: SpeechErrorKind, detail: string) => void;
  onEnd?: () => void;
}

export interface SpeechRecognitionSession {
  stop: () => void;
  abort: () => void;
}

export interface BrowserSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionNativeEvent) => void) | null;
  onerror: ((ev: { error?: string; message?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export interface SpeechRecognitionNativeEvent {
  resultIndex?: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string; confidence: number };
  }>;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => BrowserSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognitionLike;
    __SAFEDECISION_MOCK_SPEECH__?: {
      start: (
        lang: string,
        callbacks: SpeechRecognitionCallbacks,
      ) => SpeechRecognitionSession;
    };
  }
}

export function getSpeechLocale(language: LanguageMode): string {
  switch (language) {
    case 'hi':
      return 'hi-IN';
    case 'hinglish':
      return 'en-IN';
    case 'en':
    default:
      return 'en-IN';
  }
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.__SAFEDECISION_MOCK_SPEECH__ ||
      window.SpeechRecognition ||
      window.webkitSpeechRecognition,
  );
}

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getSpeechErrorMessage(
  kind: SpeechErrorKind,
  language: LanguageMode,
): string {
  const messages: Record<SpeechErrorKind, Record<LanguageMode, string>> = {
    unsupported_browser: {
      en: 'Voice microphone is not supported in this browser. Please type or edit the message below.',
      hi: 'इस ब्राउज़र में माइक्रोफ़ोन वॉइस सुविधा उपलब्ध नहीं है। कृपया नीचे संदेश टाइप करें।',
      hinglish:
        'Is browser mein voice mic supported nahi hai. Kripya neeche text box mein type ya edit karein.',
    },
    permission_denied: {
      en: 'Microphone permission was denied. Allow mic access in browser settings or type/edit your message below.',
      hi: 'माइक्रोफ़ोन की अनुमति अस्वीकार की गई। ब्राउज़र सेटिंग से अनुमति दें या नीचे टाइप करें।',
      hinglish:
        'Mic permission deny ho gayi hai. Browser settings se mic allow karein ya neeche type karein.',
    },
    no_speech_silence: {
      en: 'No speech detected. Please speak closer to the mic or type your request below.',
      hi: 'कोई आवाज़ सुनाई नहीं दी। कृपया माइक के पास बोलें या नीचे टाइप करें।',
      hinglish:
        'Koi awaaz sunai nahi di. Kripya mic ke paas bolein ya neeche type karein.',
    },
    low_audio_confidence: {
      en: 'Background noise may have affected recognition. Please review and edit the transcript before checking.',
      hi: 'शोर के कारण आवाज़ स्पष्ट नहीं थी। कृपया जांच से पहले नीचे लिखा संदेश पढ़कर सुधारें।',
      hinglish:
        'Background noise ki wajah se shabd unclear ho sakte hain. Check karne se pehle transcript zaroor padh kar edit karein.',
    },
    audio_capture_error: {
      en: 'No working microphone was detected. Please check your mic or use text input below.',
      hi: 'कोई चालू माइक्रोफ़ोन नहीं मिला। कृपया माइक जांचें या नीचे टाइप करें।',
      hinglish:
        'Working microphone nahi mila. Mic check karein ya neeche type karein.',
    },
    network_error: {
      en: 'Browser speech service had a network hiccup. You can retry the mic or type directly below.',
      hi: 'ब्राउज़र वॉइस सेवा में नेटवर्क समस्या आई। दोबारा कोशिश करें या नीचे टाइप करें।',
      hinglish:
        'Browser speech service mein network issue aaya. Dobara try karein ya neeche type karein.',
    },
    aborted: {
      en: 'Listening stopped.',
      hi: 'सुनना रोका गया।',
      hinglish: 'Listening rok di gayi.',
    },
  };

  return messages[kind][language];
}

export function startSpeechListening(
  language: LanguageMode,
  callbacks: SpeechRecognitionCallbacks,
): SpeechRecognitionSession | null {
  if (typeof window === 'undefined') {
    callbacks.onError('unsupported_browser', 'Window unavailable');
    return null;
  }

  // Stop any active speech synthesis when user starts speaking (barge-in / interruption)
  stopSpeaking();

  const locale = getSpeechLocale(language);

  if (window.__SAFEDECISION_MOCK_SPEECH__) {
    return window.__SAFEDECISION_MOCK_SPEECH__.start(locale, callbacks);
  }

  const RecognitionCtor = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!RecognitionCtor) {
    callbacks.onError('unsupported_browser', 'SpeechRecognition API missing');
    return null;
  }

  const recognition = new RecognitionCtor();
  recognition.lang = locale;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let receivedFinal = false;
  let silenceTimer: ReturnType<typeof setTimeout> | null = null;

  const clearSilenceTimer = () => {
    if (silenceTimer) {
      clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  };

  // Guard against browser hanging silently without firing no-speech
  silenceTimer = setTimeout(() => {
    if (!receivedFinal) {
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      callbacks.onError('no_speech_silence', 'Silence timeout reached');
    }
  }, 12000);

  recognition.onresult = (event: SpeechRecognitionNativeEvent) => {
    clearSilenceTimer();
    let interim = '';
    let finalTranscript = '';
    let lowestConfidence = 1;

    for (let i = 0; i < event.results.length; i += 1) {
      const result = event.results[i];
      const alt = result[0];
      if (!alt) continue;
      if (result.isFinal) {
        finalTranscript += (finalTranscript ? ' ' : '') + alt.transcript.trim();
        if (typeof alt.confidence === 'number' && alt.confidence > 0) {
          lowestConfidence = Math.min(lowestConfidence, alt.confidence);
        }
      } else {
        interim += (interim ? ' ' : '') + alt.transcript.trim();
      }
    }

    if (interim && callbacks.onInterim) {
      callbacks.onInterim(interim);
    }

    if (finalTranscript) {
      receivedFinal = true;
      callbacks.onFinal({
        transcript: finalTranscript,
        isFinal: true,
        confidence: lowestConfidence,
      });
    }
  };

  recognition.onerror = (ev) => {
    clearSilenceTimer();
    const errCode = ev.error ?? 'unknown';
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
      callbacks.onError('permission_denied', ev.message ?? errCode);
    } else if (errCode === 'no-speech') {
      callbacks.onError('no_speech_silence', ev.message ?? errCode);
    } else if (errCode === 'audio-capture') {
      callbacks.onError('audio_capture_error', ev.message ?? errCode);
    } else if (errCode === 'network') {
      callbacks.onError('network_error', ev.message ?? errCode);
    } else if (errCode === 'aborted') {
      callbacks.onError('aborted', ev.message ?? errCode);
    } else {
      callbacks.onError('audio_capture_error', ev.message ?? errCode);
    }
  };

  recognition.onend = () => {
    clearSilenceTimer();
    callbacks.onEnd?.();
  };

  try {
    recognition.start();
  } catch (err) {
    clearSilenceTimer();
    callbacks.onError(
      'audio_capture_error',
      err instanceof Error ? err.message : 'Failed to start recognition',
    );
    return null;
  }

  return {
    stop: () => {
      clearSilenceTimer();
      try {
        recognition.stop();
      } catch {
        // ignore
      }
    },
    abort: () => {
      clearSilenceTimer();
      try {
        recognition.abort();
      } catch {
        // ignore
      }
    },
  };
}

export function speakText(text: string, language: LanguageMode): void {
  if (!isSpeechSynthesisSupported() || !text.trim()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = getSpeechLocale(language);
    utterance.lang = targetLang;
    utterance.rate = 0.95; // Slightly slower & clearer for elderly users
    utterance.pitch = 1.0;

    const voices = window.speechSynthesis.getVoices();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ??
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.split('-')[0]));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore synthesis failures in headless or muted environments
  }
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}
