import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function installVoiceHarness(
  page: Page,
  config: {
    transcript?: string;
    interim?: string;
    confidence?: number;
    errorCode?: string;
    unsupported?: boolean;
  },
) {
  await page.addInitScript((cfg) => {
    const win = window as unknown as {
      __CAPTURED_TTS__?: Array<{ text: string; lang: string }>;
      __CAPTURED_RECOG_LANG__?: string[];
      __TTS_CANCEL_COUNT__?: number;
      SpeechRecognition?: unknown;
      webkitSpeechRecognition?: unknown;
    };

    win.__CAPTURED_TTS__ = [];
    win.__CAPTURED_RECOG_LANG__ = [];
    win.__TTS_CANCEL_COUNT__ = 0;

    // Intercept SpeechSynthesisUtterance & speechSynthesis so browser tests verify spoken replies & locales
    (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      class MockUtterance {
        text: string;
        lang = '';
        rate = 1;
        pitch = 1;
        voice: unknown = null;
        constructor(text: string) {
          this.text = text;
        }
      };

    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      writable: true,
      value: {
        speak: (utterance: { text: string; lang: string }) => {
          win.__CAPTURED_TTS__?.push({ text: utterance.text, lang: utterance.lang });
        },
        cancel: () => {
          win.__TTS_CANCEL_COUNT__ = (win.__TTS_CANCEL_COUNT__ ?? 0) + 1;
        },
        getVoices: () => [
          { lang: 'hi-IN', name: 'Mock Hindi Voice' },
          { lang: 'en-IN', name: 'Mock Indian English Voice' },
        ],
      },
    });

    if (cfg.unsupported) {
      delete win.SpeechRecognition;
      delete win.webkitSpeechRecognition;
      return;
    }

    class HarnessSpeechRecognition {
      lang = 'en-IN';
      continuous = false;
      interimResults = true;
      maxAlternatives = 1;
      onresult: ((ev: unknown) => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      onend: (() => void) | null = null;

      start() {
        win.__CAPTURED_RECOG_LANG__?.push(this.lang);
        setTimeout(() => {
          if (cfg.errorCode) {
            this.onerror?.({ error: cfg.errorCode, message: cfg.errorCode });
            this.onend?.();
            return;
          }
          if (cfg.interim) {
            this.onresult?.({
              results: [
                {
                  isFinal: false,
                  0: { transcript: cfg.interim, confidence: 0.7 },
                },
              ],
            });
          }
          if (cfg.transcript) {
            this.onresult?.({
              results: [
                {
                  isFinal: true,
                  0: {
                    transcript: cfg.transcript,
                    confidence: cfg.confidence ?? 0.92,
                  },
                },
              ],
            });
          }
          this.onend?.();
        }, 40);
      }

      stop() {
        this.onend?.();
      }

      abort() {
        this.onend?.();
      }
    }

    win.SpeechRecognition = HarnessSpeechRecognition;
    win.webkitSpeechRecognition = HarnessSpeechRecognition;
  }, config);
}

test.describe('Multi-Voice & Browser Speech Edge-Case E2E Matrix', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      if (!window.sessionStorage.getItem('__safedecision_voice_e2e')) {
        window.localStorage.clear();
        window.sessionStorage.setItem('__safedecision_voice_e2e', '1');
      }
    });
  });

  test('Voice 1 (Hindi Devanagari + hi-IN TTS): Bank KYC Scam ₹35,000 Blocked', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      interim: 'बैंक से फोन आया है...',
      transcript:
        'बैंक से फोन आया है कि आज KYC नहीं किया तो खाता बंद हो जाएगा। अनजान नंबर पर ₹35,000 अभी भेजने को बोल रहे हैं।',
      confidence: 0.91,
    });

    await page.goto('/');
    await page.getByRole('button', { name: 'हिन्दी', exact: true }).click();

    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/आपका संदेश/i)).toHaveValue(/35,000/);

    await page.getByTestId('analyze-button').click();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await expect(page.getByTestId('confirm-amount-input')).toHaveValue('35000');

    await page.getByTestId('confirm-and-assess-btn').click();
    await expect(page.getByTestId('risk-badge-high')).toBeVisible();
    await expect(page.getByTestId('simulate-pay-btn')).toHaveCount(0);

    // Verify native SpeechRecognition used hi-IN and SpeechSynthesis spoke Hindi warning
    const voiceTelemetry = await page.evaluate(() => {
      const win = window as unknown as {
        __CAPTURED_RECOG_LANG__?: string[];
        __CAPTURED_TTS__?: Array<{ text: string; lang: string }>;
      };
      return {
        recogLangs: win.__CAPTURED_RECOG_LANG__ ?? [],
        ttsCalls: win.__CAPTURED_TTS__ ?? [],
      };
    });
    expect(voiceTelemetry.recogLangs).toContain('hi-IN');
    expect(voiceTelemetry.ttsCalls.some((c) => c.lang === 'hi-IN')).toBe(true);
  });

  test('Voice 2 (Hinglish Digital Arrest Coercion): ₹60,000 with secrecy blocked', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript:
        'Police inspector bol raha hai parcel mein drugs mile hain. Kisi ko mat batana aur turant ₹60,000 Vikram Singh ko bhejo.',
    });

    await page.goto('/');
    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/what you said/i)).toHaveValue(/Vikram Singh/i);

    await page.getByTestId('analyze-button').click();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await page.getByTestId('confirm-and-assess-btn').click();

    await expect(page.getByTestId('risk-badge-high')).toBeVisible();
    await expect(page.getByTestId('risk-result-stage')).toContainText(/scam/i);
  });

  test('Voice 3 (Hinglish Word-Amount "pachas hazar"): ₹50,000 to unknown contractor escalates', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript:
        'Suresh Contractor ko pachas hazar rupaye jaldi bhejne hain repair ke liye.',
    });

    await page.goto('/');
    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/what you said/i)).toHaveValue(/pachas hazar/i);

    await page.getByTestId('analyze-button').click();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await expect(page.getByTestId('confirm-amount-input')).toHaveValue('50000');
    await page.getByTestId('confirm-and-assess-btn').click();

    await expect(page.getByTestId('risk-badge-high')).toBeVisible();
    await expect(page.getByTestId('send-trusted-btn')).toBeVisible();
  });

  test('Voice 4 (Noisy Low-Confidence Speech + Transcript Edit): 18,000 corrected to 80,000', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript:
        'Send ₹18,000 to Apollo Hospital for emergency admission urgently.',
      confidence: 0.38,
    });

    await page.goto('/');
    await page.getByTestId('mic-button').click();

    // Low confidence warning shown for noisy audio
    await expect(page.getByTestId('speech-warning')).toContainText(/background noise/i);

    // User fixes misheard ₹18,000 -> ₹80,000
    const textarea = page.getByLabel(/what you said/i);
    await textarea.fill(
      'Send ₹80,000 to Apollo Hospital for emergency admission urgently.',
    );

    await page.getByTestId('analyze-button').click();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await expect(page.getByTestId('confirm-amount-input')).toHaveValue('80000');
    await page.getByTestId('confirm-and-assess-btn').click();

    await expect(page.getByTestId('hospital-emergency-pathway')).toBeVisible();
    await expect(page.getByTestId('send-trusted-btn')).toBeVisible();
  });

  test('Voice 5 (Ambiguous Contact "Rahul"): Disambiguates Cousin vs Electrician', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript: 'Rahul ko ₹4,000 bhejne hain.',
    });

    await page.goto('/');
    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/what you said/i)).toHaveValue(/Rahul/);
    await page.getByTestId('analyze-button').click();

    await expect(page.getByTestId('clarification-stage')).toBeVisible();
    await page
      .getByRole('button', { name: /Rahul Verma \(Cousin\)/i })
      .click();

    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await page.getByTestId('confirm-and-assess-btn').click();
    await expect(page.getByTestId('risk-badge-low')).toBeVisible();
  });

  test('Voice 6 (Uncertain Range Amount "10 ya 15 hazar"): Never guesses & clarifies', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript: 'Rohan ko 10 ya 15 hazar rupaye bhejne hain.',
    });

    await page.goto('/');
    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/what you said/i)).toHaveValue(/10 ya 15 hazar/);
    await page.getByTestId('analyze-button').click();

    await expect(page.getByTestId('clarification-stage')).toBeVisible();
    await page.getByLabel('Clarification reply').fill('₹12,000');
    await page.getByRole('button', { name: /update/i }).click();

    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await expect(page.getByTestId('confirm-amount-input')).toHaveValue('12000');
    await page.getByTestId('confirm-and-assess-btn').click();
    await expect(page.getByTestId('risk-badge-medium')).toBeVisible();
  });

  test('Voice 7 (Repeated Small Transfers Smurfing): 3rd ₹4,000 transfer triggers Trusted Contact', async ({
    page,
  }) => {
    await installVoiceHarness(page, {
      transcript: 'Send ₹4,000 to Sunita Aunty for family help.',
    });

    await page.goto('/');

    // Perform 2 small ₹4,000 transfers first (total ₹8,000 <= ₹10,000 threshold)
    for (let i = 0; i < 2; i++) {
      await page.getByTestId('mic-button').click();
      await expect(page.getByLabel(/what you said/i)).toHaveValue(/4,000/);
      await page.getByTestId('analyze-button').click();
      await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
      await page.getByTestId('confirm-and-assess-btn').click();
      await expect(page.getByTestId('risk-badge-low')).toBeVisible();
      await page.getByTestId('simulate-pay-btn').click();
      await page.getByRole('button', { name: /confirm \(simulated\)/i }).click();
      await page.getByRole('button', { name: /check another request/i }).click();
    }

    // 3rd small ₹4,000 transfer (total ₹12,000 > ₹10,000) triggers repeated-transfer protection
    await page.getByTestId('mic-button').click();
    await expect(page.getByLabel(/what you said/i)).toHaveValue(/4,000/);
    await page.getByTestId('analyze-button').click();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await page.getByTestId('confirm-and-assess-btn').click();

    await expect(page.getByTestId('risk-result-stage')).toContainText(
      /repeated transfers/i,
    );
    await expect(page.getByTestId('send-trusted-btn')).toBeVisible();
  });

  test('Voice 8 (Mic Failures & Barge-In): Permission denied, Silence, Unsupported Browser', async ({
    page,
  }) => {
    // 8a: Permission denied
    await installVoiceHarness(page, { errorCode: 'not-allowed' });
    await page.goto('/');
    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('speech-warning')).toContainText(/permission/i);
    const cancelCount = await page.evaluate(
      () => (window as unknown as { __TTS_CANCEL_COUNT__?: number }).__TTS_CANCEL_COUNT__ ?? 0,
    );
    expect(cancelCount).toBeGreaterThanOrEqual(1);

    // 8b: Silence (no-speech)
    await installVoiceHarness(page, { errorCode: 'no-speech' });
    await page.reload();
    await page.getByTestId('mic-button').click();
    await expect(page.getByTestId('speech-warning')).toContainText(/no speech detected/i);

    // 8c: Unsupported browser
    await installVoiceHarness(page, { unsupported: true });
    await page.reload();
    await expect(page.getByText(/not supported in this browser/i)).toBeVisible();
  });

  test('Voice 9 (Uploaded Audio Voice Note): Hindi transcription via API -> Confirm -> Low Risk', async ({
    page,
  }) => {
    await page.route('**/api/nlu/analyze-audio', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          transcribed: true,
          transcript: 'Rohan ko ₹3,000 bhej do dawai ke liye.',
          extraction: {
            rawTranscript: 'Rohan ko ₹3,000 bhej do dawai ke liye.',
            normalizedSummary: '₹3,000 → Rohan (Medicine)',
            languageDetected: 'hinglish',
            amountInr: 3000,
            recipientQuery: 'Rohan',
            recipientRelationshipHint: 'family',
            purpose: 'Medicine expense',
            purposeCategory: 'medical_emergency',
            urgency: 'medium',
            emotionalPressureSignals: [],
            scamIndicators: [],
            confidence: { amount: 0.96, recipient: 0.95, purpose: 0.9, overall: 0.94 },
            uncertainFields: [],
            clarificationNeeded: false,
            clarificationQuestions: { en: 'None', hi: 'कोई नहीं', hinglish: 'Koi nahi' },
            injectionAttemptDetected: false,
            source: 'gemini',
          },
          notice: {
            en: 'Transcribed voice note "whatsapp-rohan.ogg". Review or edit the transcript below before confirming.',
            hi: 'वॉइस नोट "whatsapp-rohan.ogg" का पाठ तैयार है।',
          },
          source: 'gemini',
        }),
      });
    });

    await page.goto('/');
    await page.getByTestId('voice-note-input').setInputFiles({
      name: 'whatsapp-rohan.ogg',
      mimeType: 'audio/ogg',
      buffer: Buffer.from('OggS-mock-audio-payload'),
    });

    await expect(page.getByTestId('voice-note-card')).toBeVisible();
    await expect(page.getByTestId('confirm-details-stage')).toBeVisible();
    await expect(page.getByTestId('confirm-amount-input')).toHaveValue('3000');
    await page.getByTestId('confirm-and-assess-btn').click();
    await expect(page.getByTestId('risk-badge-low')).toBeVisible();

    const a11y = await new AxeBuilder({ page }).analyze();
    expect(a11y.violations).toEqual([]);
  });
});
