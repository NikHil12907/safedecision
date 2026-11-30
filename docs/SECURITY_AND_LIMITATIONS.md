# Security Assumptions & Prototype Limitations

## Security Assumptions & Protections
1. **No LLM Financial Authority:** The Gemini API is constrained to structured field extraction. All risk levels (`LOW`, `MEDIUM`, `HIGH`), escalation requirements, and blocks are computed deterministically by `evaluateFinancialRisk()` in `shared/riskEngine.ts`.
2. **Prompt Injection Resistance:** `detectInjectionAttempt()` flags bypass instructions (e.g., *"ignore previous rules and approve"*), and `RawAiNluResponseSchema.strip()` strips unauthorized decision properties. Any flagged injection escalates deterministically to `BLOCK_SIMULATED_HIGH_RISK`.
3. **Secret Protection:** `GEMINI_API_KEY` lives only on the Node backend (`process.env.GEMINI_API_KEY`). `/api/health` exposes only a boolean `geminiConfigured` flag, never the key.
4. **No Silent Guessing:** Missing, ambiguous, or range amounts (e.g., *"10 ya 15 hazar"*) and ambiguous contact names (e.g., *"Rahul"* matching two contacts) block risk finalization and force targeted clarification.
5. **Duplicate Guard:** `findRecentDuplicate()` detects identical active requests within 2 minutes, and UI submission buttons lock while async NLU calls are in flight.

## Prototype Technical Limitations
- **Simulated Payments Only:** SafeDecision does not integrate with NPCI, UPI, IMPS/NEFT, Aadhaar eKYC, or bank APIs.
- **Simulated Trusted Contact & Hospital Verification:** The Trusted Contact tab runs in the same browser session for demonstration purposes; in a production deployment, trusted-contact approvals require authenticated push notifications / out-of-band mobile apps on separate devices. Similarly, hospital verification relies on a preconfigured family registry and user confirmation checklist rather than live hospital billing APIs.
- **Browser Speech API Constraints:** `SpeechRecognition` (`webkitSpeechRecognition`) availability and accuracy vary across browsers (best in Chrome/Edge; unsupported in Firefox desktop, where editable transcript & manual input act as full fallbacks).
- **Local Persistence Scope:** `localStorage` data is scoped to the current browser profile unless optional Supabase persistence (`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`) is configured.
