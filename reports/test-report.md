# SafeDecision Verification & Test Report

- **Generated At:** 2026-11-30T18:09:48.914Z
- **Node.js:** v24.19.0
- **OS / Arch:** win32 10.0.26300 (x64)

## Overall Automated Test Summary

| Suite | Total | Passed | Failed | Skipped | Executed |
| --- | ---: | ---: | ---: | ---: | --- |
| Vitest (Unit, Characterization & Integration + Axe) | 31 | 31 | 0 | 0 | Yes |
| Playwright (End-to-End + Axe Accessibility) | 6 | 6 | 0 | 0 | Yes |
| **Combined Total** | **37** | **37** | **0** | **0** | - |

## Quality Gate Checks

| Check | Exit Code | Summary |
| --- | ---: | --- |
| dependencyCheck | 0 | npm install reported 0 vulnerabilities; npm ls verified dependency tree; npm audit returned ENOTFOUND offline. |
| typecheck | 0 | tsc -b --noEmit && tsc -p tsconfig.server.json --noEmit passed with 0 errors |
| lint | 0 | eslint . passed with 0 errors and 0 warnings |
| build | 0 | tsc -b && vite build && tsc -p tsconfig.server.json succeeded (dist/ + dist-server/) |

## Code Coverage (Vitest V8)

| Metric | Covered | Total | Percentage |
| --- | ---: | ---: | ---: |
| Statements | 738 | 917 | 80.47% |
| Branches | 643 | 890 | 72.24% |
| Functions | 134 | 203 | 66% |
| Lines | 713 | 864 | 82.52% |

## Vitest Suites Breakdown

- `tests\characterization\characterization.test.ts` — 13/13 passed (0 failed, 0 skipped)
- `tests\integration\appFlows.test.tsx` — 3/3 passed (0 failed, 0 skipped)
- `tests\unit\nluAndBackend.test.ts` — 7/7 passed (0 failed, 0 skipped)
- `tests\unit\riskEngine.test.ts` — 5/5 passed (0 failed, 0 skipped)
- `tests\unit\speechService.test.ts` — 3/3 passed (0 failed, 0 skipped)

## Playwright E2E Cases

- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (2797ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (2360ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (985ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (974ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1387ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1681ms)

## Failure Details

No test failures recorded in this run.
