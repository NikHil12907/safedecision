# SafeDecision (Prototype)

> **PROTOTYPE DECLARATION & SIMULATION DISCLAIMER**
> SafeDecision is a **working hackathon prototype** built for demonstration and evaluation purposes only. All payment evaluations, risk scores, trusted-contact approvals/rejections, and emergency hospital verification steps are **100% simulated** using browser `localStorage` (and optional Supabase sync). **No real bank accounts, UPI IDs, payment gateways, or actual financial authorizations are connected or initiated.**

- **Live Vercel URL:** https://safedecision.vercel.app
- **GitHub Repository:** https://github.com/NikHil12907/safedecision

---

## Overview

SafeDecision is a voice-first financial safety assistant designed for Indian families, parents, and elderly household decision-makers. It helps users pause and evaluate urgent payment requests before acting under emotional pressure.

- **Clean English UI with Hindi Support:** The interface defaults to **English** and switches to **हिन्दी (Hindi)** when the user selects **हिन्दी**.
- **Multilingual Speech & NLU Comprehension:** Understands spoken or typed requests in **English**, **Hindi**, and mixed **Hinglish** (e.g., *"Mere cousin ka accident ho gaya hai. Hospital mein ₹80,000 bhejne hain. Jaldi karna hai."*).
- **Strict Separation of Responsibilities:** Speech capture (`Web Speech API`), natural-language extraction (`Gemini API` via secure backend + offline deterministic fallback), and financial risk scoring (`Zero-LLM Deterministic Rule Engine`) are cleanly separated. An LLM can never authorize a transaction or override risk rules.

---

## Core User Journey

1. **Speak, Upload Voice Note, or Type Request:** Tap **Tap & Speak Your Situation**, tap **Upload Voice Note** (supports `.mp3`, `.wav`, `.m4a`, `.ogg`/WhatsApp voice notes up to 3 MB with audio playback and server-side Gemini transcription when configured), or edit/type in the transcript box.
2. **Error Recovery & Transcript Correction:** Handles mic permission denial, unsupported browsers, silence, and noisy low-confidence speech with clear recovery prompts and editable transcripts.
3. **Targeted Clarification:** If the amount or recipient is missing, uncertain (e.g., *"10 or 15 thousand"*), or ambiguous (e.g., multiple contacts named *"Rahul"*), SafeDecision asks **only** for the unclear detail—never guessing silently.
4. **Confirm Extracted Details:** User reviews and can edit **Amount (`₹`)**, **Recipient**, **Purpose**, and **Urgency** before risk evaluation.
5. **Deterministic Risk Assessment:** Evaluates recipient familiarity, household limits, 24h cumulative transfers (repeated small-transfer detection), emotional pressure/scam patterns, prompt-injection attempts, and preconfigured verified hospital beneficiaries.
6. **Trusted-Contact Verification & Simulated Decision:** High-risk/high-value requests escalate to the separate **Trusted Contact** desk for simulated family approval or rejection. Preconfigured verified hospitals follow an emergency verification checklist.
7. **Persistent Activity History:** All evaluated checks and decisions persist in `localStorage` across browser refreshes.

---

## Testing on Mobile (Phone)

- Open **https://safedecision.vercel.app** in **Chrome (Android)** or **Safari (iOS)**.
- **Microphone During Calls:** Mobile operating systems restrict browser microphone capture while an active cellular or WhatsApp call holds audio focus. Put the caller on hold or hang up before tapping the microphone button, or type/edit the request directly while on speakerphone.
- **Vercel Deployment Protection Note:** If Vercel Authentication is enabled on the project, either sign in with your Vercel account on mobile or disable **Vercel Authentication** in **Vercel Dashboard → Project Settings → Deployment Protection** for public judge access.

---

## Local Setup & Running

### Prerequisites
- Node.js `>= 20` (tested on `v24.19.0`)
- `npm`

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (Optional)
SafeDecision works **100% offline / without external API keys** using its local NLU and `localStorage` persistence. To enable live Gemini NLU or optional Supabase sync:

```bash
cp .env.example .env
```

Environment variables (`.env.example`):
- `PORT=3001` — Local Express API port
- `GEMINI_API_KEY=` — Optional server-side Google Gemini API key (never exposed to frontend)
- `GEMINI_MODEL=gemini-2.5-flash` — Configurable Gemini model
- `GEMINI_TIMEOUT_MS=8000` — Timeout before automatic local NLU fallback
- `VITE_SUPABASE_URL=` & `VITE_SUPABASE_ANON_KEY=` — Optional Supabase persistence sync

### 3. Run in Development
```bash
npm run dev
```
- Frontend: `http://127.0.0.1:5173`
- Backend API: `http://localhost:3001` (`/api/health`, `/api/nlu/analyze`)

### 4. Production Build & Start
```bash
npm run build
npm start
```

### 5. Run with Docker

#### Prerequisites
- Docker Engine / Docker Desktop (with Docker Compose v2)

#### Option A: Using Docker Compose (Recommended)
1. *(Optional)* Copy `.env.example` to `.env` and add `GEMINI_API_KEY` if you want live Gemini NLU and audio transcription. Without `.env`, the container still runs cleanly in offline mode:
   ```bash
   cp .env.example .env
   ```
2. Build and start the container:
   ```bash
   docker compose up --build
   ```
   To run in the background, view logs, or stop:
   ```bash
   docker compose up -d --build
   docker compose logs -f
   docker compose down
   ```

#### Option B: Using Docker CLI Directly
1. Build the multi-stage production image:
   ```bash
   docker build -t safedecision .
   ```
2. Run in offline mode (no external API keys required):
   ```bash
   docker run --rm -p 3001:3001 safedecision
   ```
   Or pass your `.env` file / Gemini key:
   ```bash
   docker run --rm -p 3001:3001 --env-file .env safedecision
   ```

#### Verify Container Endpoints
- App UI: `http://localhost:3001`
- Healthcheck: `http://localhost:3001/api/health`
- Text NLU: `POST http://localhost:3001/api/nlu/analyze`
- Voice Note Audio NLU: `POST http://localhost:3001/api/nlu/analyze-audio`

### 6. Deploy to Vercel
Vercel serverless endpoints are configured in `api/health.ts`, `api/nlu/analyze.ts`, `api/nlu/analyze-audio.ts`, and `vercel.json`:
```bash
vercel deploy --prod --yes
```

---

## Verification & Test Summary

Latest verified run (see [reports/test-report.md](./reports/test-report.md)):
- **TypeScript (`npm run typecheck`):** Passed (0 errors)
- **ESLint (`npm run lint`):** Passed (0 errors, 0 warnings)
- **Vitest (`npm run test:coverage`):** **31 / 31 passed** (13 characterization, 15 unit, 3 React integration + `vitest-axe` accessibility checks; 80.47% statements / 82.52% lines)
- **Playwright (`npm run test:e2e`):** **6 / 6 passed** across desktop and mobile viewports including `@axe-core/playwright` accessibility checks

### Commands
```bash
npm run typecheck       # TypeScript validation (client + server + api)
npm run lint            # ESLint checks
npm run test            # Vitest unit, characterization, and integration tests
npm run test:coverage   # Vitest with V8 code coverage
npm run test:e2e        # Playwright end-to-end & accessibility suite
npm run report:generate # Generate reports/test-report.{md,json,html}
```

Additional documentation:
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)
- [docs/SECURITY_AND_LIMITATIONS.md](./docs/SECURITY_AND_LIMITATIONS.md)
- [docs/MANUAL_TESTING_CHECKLIST.md](./docs/MANUAL_TESTING_CHECKLIST.md)
- [reports/test-report.md](./reports/test-report.md)
