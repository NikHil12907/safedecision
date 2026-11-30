import { describe, expect, it, vi } from 'vitest';
import {
  getSpeechErrorMessage,
  getSpeechLocale,
  speakText,
  startSpeechListening,
  type BrowserSpeechRecognitionLike,
} from '../../src/services/speech/speechService.js';

describe('Speech Recognition & Synthesis Service', () => {
  it('maps Indian language modes to appropriate recognition locales', () => {
    expect(getSpeechLocale('hi')).toBe('hi-IN');
    expect(getSpeechLocale('hinglish')).toBe('en-IN');
    expect(getSpeechLocale('en')).toBe('en-IN');
  });

  it('reports unsupported_browser cleanly when SpeechRecognition API is absent', () => {
    delete window.SpeechRecognition;
    delete window.webkitSpeechRecognition;

    const onError = vi.fn();
    const session = startSpeechListening('hinglish', {
      onFinal: vi.fn(),
      onError,
    });

    expect(session).toBeNull();
    expect(onError).toHaveBeenCalledWith('unsupported_browser', expect.any(String));
    expect(getSpeechErrorMessage('unsupported_browser', 'hi')).toContain('माइक्रोफ़ोन');
  });

  it('handles permission denial, silence, and noisy/interrupted speech gracefully', () => {
    let instance: BrowserSpeechRecognitionLike | undefined;
    class FakeSpeechRecognition implements BrowserSpeechRecognitionLike {
      lang = '';
      continuous = false;
      interimResults = false;
      maxAlternatives = 1;
      onresult: BrowserSpeechRecognitionLike['onresult'] = null;
      onerror: BrowserSpeechRecognitionLike['onerror'] = null;
      onend: BrowserSpeechRecognitionLike['onend'] = null;
      start = vi.fn();
      stop = vi.fn();
      abort = vi.fn();
      constructor() {
        // eslint-disable-next-line @typescript-eslint/no-this-alias
        instance = this;
      }
    }

    window.SpeechRecognition = FakeSpeechRecognition;

    const onInterim = vi.fn();
    const onFinal = vi.fn();
    const onError = vi.fn();
    const cancelSpy = vi.spyOn(window.speechSynthesis, 'cancel');

    speakText('Testing barge-in', 'en');
    const session = startSpeechListening('hinglish', {
      onInterim,
      onFinal,
      onError,
    });

    // Starting mic immediately interrupts active speech synthesis (barge-in)
    expect(cancelSpy).toHaveBeenCalled();
    expect(session).not.toBeNull();
    expect(instance).toBeDefined();
    const activeInstance = instance!;
    expect(activeInstance.lang).toBe('en-IN');

    // Interim result
    activeInstance.onresult?.({
      results: [{ isFinal: false, 0: { transcript: 'Mere cousin', confidence: 0.8 } }],
    });
    expect(onInterim).toHaveBeenCalledWith('Mere cousin');

    // Low-confidence final transcript (background noise)
    activeInstance.onresult?.({
      results: [
        {
          isFinal: true,
          0: { transcript: 'Mere cousin ka 18000 bhejna hai', confidence: 0.42 },
        },
      ],
    });
    expect(onFinal).toHaveBeenCalledWith({
      transcript: 'Mere cousin ka 18000 bhejna hai',
      isFinal: true,
      confidence: 0.42,
    });

    // Permission denied error
    activeInstance.onerror?.({ error: 'not-allowed', message: 'Permission denied' });
    expect(onError).toHaveBeenCalledWith('permission_denied', 'Permission denied');

    // Silence (no-speech) error
    activeInstance.onerror?.({ error: 'no-speech' });
    expect(onError).toHaveBeenCalledWith('no_speech_silence', 'no-speech');

    delete window.SpeechRecognition;
  });
});
