# SafeDecision Architecture

SafeDecision enforces strict separation of responsibilities across four independent layers:

```
┌───────────────────────────┐
│ 1. Speech Interface Layer │  src/services/speech/speechService.ts
│  Web Speech API + TTS     │  Handles mic permissions, silence, noise confidence,
│  Editable Transcript UI   │  barge-in interruption, and manual fallback.
└─────────────┬─────────────┘
              ▼
┌───────────────────────────┐
│ 2. Multilingual NLU Layer │  server/nluService.ts + shared/localNlu.ts
│  Backend Gemini API       │  Extracts structured fields ONLY (amount, recipient,
│  + Zod + Local Fallback   │  purpose, urgency, signals). Never authorizes money.
└─────────────┬─────────────┘
              ▼
┌───────────────────────────┐
│ 3. Deterministic Risk     │  shared/riskEngine.ts
│    Engine (Zero-LLM)      │  Evaluates contact familiarity, limits, 24h velocity,
│                           │  scam patterns, prompt-injection, & hospital pathway.
└─────────────┬─────────────┘
              ▼
┌───────────────────────────┐
│ 4. Verification & Storage │  src/components/TrustedContactView.tsx
│  localStorage + Optional  │  src/services/storage/persistence.ts
│  Supabase Sync            │  Simulated completion, trusted contact desk, audit log.
└───────────────────────────┘
```

## Key Architectural Decisions
- **Backend Credential Boundary:** `GEMINI_API_KEY` is read exclusively by Express (`server/index.ts` -> `server/nluService.ts`) and never bundled into `dist/` frontend assets.
- **Resilient Offline Operation:** Both server (`server/nluService.ts`) and browser (`src/services/nlu/clientNlu.ts`) gracefully fall back to `analyzeLocally()` if the key is absent, the API times out, returns HTTP 5xx, or produces malformed JSON.
- **Zero-Trust AI Parsing:** `RawAiNluResponseSchema` (`shared/schemas.ts`) uses `.strip()` so even if an AI response includes `riskLevel`, `decision`, or `approved`, those keys are discarded before reaching `evaluateFinancialRisk()`.
- **Deployment Steps:**
  1. Build both client and server (`npm run build`), producing `dist/` and `dist-server/`.
  2. Set `GEMINI_API_KEY` (optional), `PORT`, and optional `VITE_SUPABASE_*` variables in your hosting environment (Render, Railway, Fly.io, or Cloud Run).
  3. Serve via `npm start`, which hosts both `/api/*` endpoints and the static SPA from `dist/`.
