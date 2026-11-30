import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import App from '../../src/App.tsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('SafeDecision Full End-to-End Component Integration', () => {
  it('completes voice/hinglish -> clarification -> confirmation -> trusted contact approval -> refresh persistence', async () => {
    // Mock fetch to simulate offline/local backend fallback cleanly
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline test mode'));

    // Inject mock browser speech recognition simulating noisy speech followed by transcript correction
    window.__SAFEDECISION_MOCK_SPEECH__ = {
      start: (_lang, callbacks) => {
        callbacks.onInterim?.('Mere cousin ka accident...');
        callbacks.onFinal({
          transcript:
            'Mere cousin ka accident ho gaya hai. Hospital mein ₹18,000 bhejne hain. Jaldi karna hai.',
          isFinal: true,
          confidence: 0.45, // triggers low-confidence background noise prompt
        });
        callbacks.onEnd?.();
        return { stop: vi.fn(), abort: vi.fn() };
      },
    };

    const user = userEvent.setup();
    const { container, unmount } = render(<App />);

    // Defaults to pure English UI with only English and Hindi toggles
    expect(screen.getByRole('button', { name: /^English$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.queryByRole('button', { name: /^Hinglish$/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^हिन्दी$/ }));
    expect(screen.getByTestId('mic-button')).toHaveTextContent('दबाएं और अपनी बात बोलें');
    await user.click(screen.getByRole('button', { name: /^English$/ }));

    // Accessibility check on initial landing screen
    const initialAxe = await axe(container);
    expect(initialAxe.violations).toHaveLength(0);

    // 1. User taps Microphone button
    await user.click(screen.getByTestId('mic-button'));
    expect(screen.getByTestId('speech-warning')).toBeInTheDocument();

    // 2. User corrects misheard ₹18,000 -> ₹80,000 in editable transcript box
    const textarea = screen.getByLabelText(/what you said|aapne jo kaha/i);
    expect((textarea as HTMLTextAreaElement).value).toContain('18,000');
    await user.clear(textarea);
    await user.type(
      textarea,
      'Mere cousin ka accident ho gaya hai. Hospital mein ₹80,000 bhejne hain. Jaldi karna hai.',
    );

    await user.click(screen.getByTestId('analyze-button'));

    // 3. Clarification stage appears because specific hospital/recipient is missing
    await waitFor(() => {
      expect(screen.getByTestId('clarification-stage')).toBeInTheDocument();
    });

    const clarifyInput = screen.getByLabelText('Clarification reply');
    await user.type(clarifyInput, 'City Care Clinic');
    await user.click(screen.getByRole('button', { name: /update/i }));

    // 4. Confirm extracted details stage
    await waitFor(() => {
      expect(screen.getByTestId('confirm-details-stage')).toBeInTheDocument();
    });
    expect(
      (screen.getByTestId('confirm-amount-input') as HTMLInputElement).value,
    ).toBe('80000');
    expect(
      (screen.getByTestId('confirm-recipient-input') as HTMLInputElement).value,
    ).toContain('City Care Clinic');

    await user.click(screen.getByTestId('confirm-and-assess-btn'));

    // 5. High-risk assessment -> Send to Trusted Contact
    await waitFor(() => {
      expect(screen.getByTestId('risk-result-stage')).toBeInTheDocument();
    });
    expect(screen.getByTestId('risk-badge-high')).toBeInTheDocument();
    expect(screen.queryByTestId('simulate-pay-btn')).not.toBeInTheDocument();

    await user.click(screen.getByTestId('send-trusted-btn'));
    expect(screen.getByTestId('outcome-banner')).toHaveTextContent(
      /waiting for verification/i,
    );
    expect(screen.getByTestId('trusted-pending-badge')).toHaveTextContent('1');

    // 6. Trusted Contact Desk approves with note
    await user.click(screen.getByTestId('nav-trusted-tab'));
    const trustedAxe = await axe(container);
    expect(trustedAxe.violations).toHaveLength(0);

    const noteInput = screen.getByLabelText('Verification Note');
    await user.type(noteInput, 'Spoke directly to cousin and verified hospital bill.');
    await user.click(screen.getByRole('button', { name: /approve/i }));

    expect(screen.queryByTestId('trusted-pending-badge')).not.toBeInTheDocument();

    // 7. Activity tab shows approved record
    await user.click(screen.getByTestId('nav-activity-tab'));
    expect(screen.getByTestId('activity-list')).toHaveTextContent('₹80,000');
    expect(screen.getByTestId('activity-list')).toHaveTextContent(
      'Trusted Contact Approved (Simulated)',
    );

    // 8. Browser refresh persistence check (unmount + remount reading localStorage)
    unmount();
    render(<App />);
    await user.click(screen.getByTestId('nav-activity-tab'));
    expect(screen.getByTestId('activity-list')).toHaveTextContent('₹80,000');
    expect(screen.getByTestId('activity-list')).toHaveTextContent('City Care Clinic');
  });

  it('handles emergency preconfigured hospital pathway with mandatory checklist & duplicate guard', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Offline test mode'));
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText(/what you said|aapne jo kaha/i);
    await user.type(
      textarea,
      'Apollo Hospital mein emergency admission ke liye ₹15,000 abhi bhejne hain.',
    );
    await user.click(screen.getByTestId('analyze-button'));

    await waitFor(() => {
      expect(screen.getByTestId('confirm-details-stage')).toBeInTheDocument();
    });
    await user.click(screen.getByTestId('confirm-and-assess-btn'));

    await waitFor(() => {
      expect(screen.getByTestId('hospital-emergency-pathway')).toBeInTheDocument();
    });

    const payBtn = screen.getByTestId('hospital-simulate-pay-btn');
    expect(payBtn).toBeDisabled();

    const checkboxes = screen.getAllByRole('checkbox');
    for (const box of checkboxes) {
      await user.click(box);
    }
    expect(payBtn).toBeEnabled();

    await user.click(payBtn);
    await user.click(screen.getByRole('button', { name: /confirm \(simulated\)/i }));
    expect(screen.getByTestId('outcome-banner')).toHaveTextContent(
      /simulated safe decision completed/i,
    );

    // Start new check with identical details -> duplicate warning triggers
    await user.click(screen.getByRole('button', { name: /naya request|another request/i }));
    const textarea2 = screen.getByLabelText(/what you said|aapne jo kaha/i);
    await user.type(
      textarea2,
      'Apollo Hospital mein emergency admission ke liye ₹15,000 abhi bhejne hain.',
    );
    await user.click(screen.getByTestId('analyze-button'));
    await waitFor(() => {
      expect(screen.getByTestId('confirm-details-stage')).toBeInTheDocument();
    });
    await user.click(screen.getByTestId('confirm-and-assess-btn'));
    await waitFor(() => {
      expect(screen.getByTestId('duplicate-warning')).toBeInTheDocument();
    });
  });

  it('handles microphone permission denial gracefully and focuses manual fallback', async () => {
    window.__SAFEDECISION_MOCK_SPEECH__ = {
      start: (_lang, callbacks) => {
        callbacks.onError('permission_denied', 'Permission denied');
        return { stop: vi.fn(), abort: vi.fn() };
      },
    };

    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByTestId('mic-button'));

    expect(screen.getByTestId('speech-warning')).toHaveTextContent(/permission/i);
  });

  it('supports uploading a voice note both with transcription and offline playback fallback', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        transcribed: true,
        transcript: 'Pay ₹1,800 to BESCOM Electricity Board for electricity bill.',
        extraction: {
          rawTranscript: 'Pay ₹1,800 to BESCOM Electricity Board for electricity bill.',
          normalizedSummary: '₹1,800 → BESCOM Electricity Board',
          languageDetected: 'en',
          amountInr: 1800,
          recipientQuery: 'BESCOM Electricity Board',
          recipientRelationshipHint: null,
          purpose: 'Electricity bill',
          purposeCategory: 'bill_or_utility',
          urgency: 'low',
          emotionalPressureSignals: [],
          scamIndicators: [],
          confidence: { amount: 0.95, recipient: 0.95, purpose: 0.9, overall: 0.93 },
          uncertainFields: [],
          clarificationNeeded: false,
          clarificationQuestions: { en: 'None', hi: 'कोई नहीं', hinglish: 'Koi nahi' },
          injectionAttemptDetected: false,
          source: 'gemini',
        },
        notice: {
          en: 'Transcribed voice note "bill.mp3". Review or edit the transcript below before confirming.',
          hi: 'वॉइस नोट "bill.mp3" का पाठ तैयार है।',
        },
        source: 'gemini',
      }),
    } as Response);

    const user = userEvent.setup();
    render(<App />);

    const fileInput = screen.getByTestId('voice-note-input') as HTMLInputElement;
    const audioFile = new File(['dummy-audio-bytes'], 'bill.mp3', { type: 'audio/mpeg' });
    // Polyfill arrayBuffer in jsdom if missing
    if (!audioFile.arrayBuffer) {
      Object.defineProperty(audioFile, 'arrayBuffer', {
        value: async () => new TextEncoder().encode('dummy-audio-bytes').buffer,
      });
    }

    await user.upload(fileInput, audioFile);

    await waitFor(() => {
      expect(screen.getByTestId('confirm-details-stage')).toBeInTheDocument();
    });
    expect(
      (screen.getByTestId('confirm-amount-input') as HTMLInputElement).value,
    ).toBe('1800');
  });
});
