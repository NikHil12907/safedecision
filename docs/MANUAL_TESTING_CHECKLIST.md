# SafeDecision Manual Testing Checklist (Real Microphones, Accents & Noise)

Automated tests verify deterministic behavior with mocked speech recognition. Use this checklist on physical devices before live demos.

## 1. Microphone & Browser Permissions
- [ ] Open SafeDecision in Chrome / Edge (desktop & Android Chrome).
- [ ] Click **Tap & Speak Your Situation** and **Deny** microphone permission:
  - Verify clear recovery banner appears in selected language (EN / HI / Hinglish).
  - Verify focus moves to the editable transcript box and manual typing works cleanly.
- [ ] Re-enable microphone permission and confirm speaking captures live interim text.
- [ ] Open in an unsupported browser (e.g., Firefox desktop without Web Speech API) and verify fallback banner + manual/sample input work without console errors.

## 2. Indian Accents, Multilingual & Code-Switching
- [ ] Speak in **Hinglish**: `"Mere cousin ka accident ho gaya hai. Hospital mein 80 hazar bhejne hain. Jaldi karna hai."`
  - Verify transcript capture, amount `80000`, clarification prompt for hospital name, and high-risk trusted-contact flow.
- [ ] Switch language toggle to **हिन्दी** and speak in Hindi: `"बैंक से फोन आया है केवाईसी अपडेट करने के लिए पैंतीस हजार भेजने हैं"`
  - Verify spoken TTS response uses Hindi (`hi-IN`) voice and clear Hindi explanation.
- [ ] Speak with regional Indian English accent: `"Send eighteen hundred rupees to BESCOM Electricity Board"` and verify `₹1,800` Low Risk flow.

## 3. Real-World Acoustic Edge Cases
- [ ] **Background Noise**: Play TV/traffic/fan noise nearby while speaking. Check if low-confidence warning appears and verify user can correct misheard numbers (e.g. `18,000` -> `80,000`) in the transcript box.
- [ ] **Silence**: Tap mic and stay silent for 10+ seconds. Verify gentle no-speech recovery prompt without freezing the UI.
- [ ] **Interruption / Barge-In**: While TTS is reading out a risk warning, tap the Microphone button and confirm TTS stops immediately so the user can speak.

## 4. Live Gemini API Check (Optional)
- [ ] Set a valid `GEMINI_API_KEY` in `.env` and restart the server (`npm.cmd run dev`).
- [ ] Check `/api/health` returns `"geminiConfigured": true` without exposing the key.
- [ ] Test a natural phrasing variation and verify result badge displays `Gemini NLU + Deterministic Rules`.
- [ ] Temporarily set an invalid `GEMINI_API_KEY` and verify automatic seamless fallback to `Offline NLU + Deterministic Rules`.
