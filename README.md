# SafeDecision — Multilingual Voice-First Financial Safety Assistant

SafeDecision is a working, testable prototype built for Indian families, parents, and elderly household decision-makers. It helps people pause and evaluate urgent payment requests in **English**, **Hindi (हिन्दी)**, and **Hinglish**, confirm extracted details, run a deterministic rule-based risk check, escalate to a **Trusted Contact** when needed, and verify genuine emergencies involving preconfigured hospital beneficiaries.

> **Simulation Disclaimer:** SafeDecision is strictly a prototype. No real bank accounts, UPI IDs, payment gateways, or actual financial authorizations are connected.

---

## Core User Journey

1. **User Speaks (or Types):** Tap the microphone button and explain the request (e.g., *"Mere cousin ka accident ho gaya hai. Hospital mein ₹80,000 bhejne hain. Jaldi karna hai."*).
2. **Transcript & Error Recovery:** Live transcript is displayed and editable so users can fix speech-to-text errors (e.g., `₹18,000` -> `₹80,000`) or recover from mic denial, silence, or noisy audio.
3. **NLU Understanding & Targeted Clarification:** Secure backend `/api/nlu/analyze` calls Gemini (when configured) or falls back seamlessly to deterministic local multilingual NLU. If amount or recipient is missing, uncertain, or ambiguous, SafeDecision asks **only** for the unclear piece.
4. **User Confirms Details:** User reviews and can edit Amount (`₹`), Recipient, Purpose, and Urgency before risk evaluation.
5. **Deterministic Risk Assessment:** Pure rule-based engine evaluates recipient familiarity, configured household limits, 24h cumulative transfers (anti-smurfing), emotional pressure/scam patterns, and verified hospital emergency pathways. **An LLM can never authorize a transaction or override risk rules.**
6. **Trusted-Contact Verification & Simulated Decision:** High-risk/high-value requests route to the separate **Trusted Contact** verification desk for simulated family approval or rejection. Preconfigured verified hospitals follow an emergency verification checklist.
7. **Persistent Activity History:** All evaluated checks, decisions, and reviews persist in `localStorage` (and optional Supabase sync if configured) across browser refreshes.

---

## Setup & Running Locally

### Prerequisites
- Node.js `>= 20` (tested on `v24.19.0`)
- `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
SafeDecision works **100% offline / without external API keys** using its local multilingual NLU and `localStorage` persistence. To enable live Gemini NLU or optional Supabase sync:

```bash
cp .env.example .env
```

Edit `.env`:
- `PORT=3001` — Backend API port
- `GEMINI_API_KEY=` — Optional server-side Google Gemini API key (never exposed to browser)
- `GEMINI_MODEL=gemini-2.5-flash` — Configurable Gemini model
- `GEMINI_TIMEOUT_MS=8000` — Timeout before automatic local NLU fallback
- `VITE_SUPABASE_URL=` & `VITE_SUPABASE_ANON_KEY=` — Optional Supabase persistence sync

### 3. Run in Development
```bash
npm run dev
```
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:3001` (`/api/health`, `/api/nlu/analyze`)

### 4. Production Build & Start
```bash
npm run build
npm start
```

---

## Verification & Testing Commands

```bash
npm run typecheck      # TypeScript validation (client + server)
npm run lint           # ESLint checks
npm run test           # Vitest unit, characterization, and React integration + axe tests
npm run test:coverage  # Vitest with V8 code coverage
npm run test:e2e       # Playwright end-to-end & accessibility suite
npm run report:generate # Generate reports/test-report.{md,json,html}
```

See also:
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/SECURITY_AND_LIMITATIONS.md](./docs/SECURITY_AND_LIMITATIONS.md)
- [docs/MANUAL_TESTING_CHECKLIST.md](./docs/MANUAL_TESTING_CHECKLIST.md)
- [reports/test-report.md](./reports/test-report.md)
