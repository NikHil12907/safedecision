# SafeDecision Verification & Test Report

- **Generated At:** 2026-12-01T14:25:00.938Z
- **Node.js:** v24.19.0
- **OS / Arch:** win32 10.0.26300 (x64)

## Overall Automated Test Summary

| Suite | Total | Passed | Failed | Skipped | Executed |
| --- | ---: | ---: | ---: | ---: | --- |
| Vitest (Unit, Characterization & Integration + Axe) | 33 | 33 | 0 | 0 | Yes |
| Playwright (End-to-End + Axe Accessibility) | 26 | 26 | 0 | 0 | Yes |
| **Combined Total** | **59** | **59** | **0** | **0** | - |

## Quality Gate Checks

| Check | Exit Code | Summary |
| --- | ---: | --- |
| dependencyCheck | 0 | npm ls verified dependency tree; npm audit --omit=dev found 0 vulnerabilities |
| typecheck | 0 | tsc -b --noEmit && tsc -p tsconfig.server.json --noEmit passed with 0 errors |
| lint | 0 | eslint . passed with 0 errors and 0 warnings |
| build | 0 | tsc -b && vite build && tsc -p tsconfig.server.json succeeded (dist/ + dist-server/) |
| productionSmokeCheck | 0 | node dist-server/server/index.js returned HTTP 200 on / and {"status":"ok","simulationOnly":true} on /api/health |

## Code Coverage (Vitest V8)

| Metric | Covered | Total | Percentage |
| --- | ---: | ---: | ---: |
| Statements | 822 | 1023 | 80.35% |
| Branches | 685 | 948 | 72.25% |
| Functions | 145 | 219 | 66.21% |
| Lines | 795 | 966 | 82.29% |

## Vitest Suites Breakdown

- `tests\characterization\characterization.test.ts` — 13/13 passed (0 failed, 0 skipped)
- `tests\integration\appFlows.test.tsx` — 4/4 passed (0 failed, 0 skipped)
- `tests\unit\nluAndBackend.test.ts` — 8/8 passed (0 failed, 0 skipped)
- `tests\unit\riskEngine.test.ts` — 5/5 passed (0 failed, 0 skipped)
- `tests\unit\speechService.test.ts` — 3/3 passed (0 failed, 0 skipped)

## Playwright E2E Cases

- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (3473ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (2605ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (1294ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (1329ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1537ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1593ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Upload Voice Note attaches audio player and runs accessibility check`: **passed** (1126ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Upload Voice Note attaches audio player and runs accessibility check`: **passed** (1177ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 1 (Hindi Devanagari + hi-IN TTS): Bank KYC Scam ₹35,000 Blocked`: **passed** (912ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 1 (Hindi Devanagari + hi-IN TTS): Bank KYC Scam ₹35,000 Blocked`: **passed** (1173ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 2 (Hinglish Digital Arrest Coercion): ₹60,000 with secrecy blocked`: **passed** (842ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 2 (Hinglish Digital Arrest Coercion): ₹60,000 with secrecy blocked`: **passed** (908ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 3 (Hinglish Word-Amount "pachas hazar"): ₹50,000 to unknown contractor escalates`: **passed** (824ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 3 (Hinglish Word-Amount "pachas hazar"): ₹50,000 to unknown contractor escalates`: **passed** (871ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 4 (Noisy Low-Confidence Speech + Transcript Edit): 18,000 corrected to 80,000`: **passed** (1008ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 4 (Noisy Low-Confidence Speech + Transcript Edit): 18,000 corrected to 80,000`: **passed** (898ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 5 (Ambiguous Contact "Rahul"): Disambiguates Cousin vs Electrician`: **passed** (1145ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 5 (Ambiguous Contact "Rahul"): Disambiguates Cousin vs Electrician`: **passed** (1263ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 6 (Uncertain Range Amount "10 ya 15 hazar"): Never guesses & clarifies`: **passed** (1075ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 6 (Uncertain Range Amount "10 ya 15 hazar"): Never guesses & clarifies`: **passed** (1130ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 7 (Repeated Small Transfers Smurfing): 3rd ₹4,000 transfer triggers Trusted Contact`: **passed** (1958ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 7 (Repeated Small Transfers Smurfing): 3rd ₹4,000 transfer triggers Trusted Contact`: **passed** (2053ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 8 (Mic Failures & Barge-In): Permission denied, Silence, Unsupported Browser`: **passed** (841ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 8 (Mic Failures & Barge-In): Permission denied, Silence, Unsupported Browser`: **passed** (861ms)
- [chromium] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 9 (Uploaded Audio Voice Note): Hindi transcription via API -> Confirm -> Low Risk`: **passed** (948ms)
- [mobile] `voiceScenarios.spec.ts > Multi-Voice & Browser Speech Edge-Case E2E Matrix > Voice 9 (Uploaded Audio Voice Note): Hindi transcription via API -> Confirm -> Low Risk`: **passed** (1057ms)

## Failure Details

No test failures recorded in this run.
