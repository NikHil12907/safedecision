# SafeDecision Verification & Test Report

- **Generated At:** 2026-11-30T18:22:25.756Z
- **Node.js:** v24.19.0
- **OS / Arch:** win32 10.0.26300 (x64)

## Overall Automated Test Summary

| Suite | Total | Passed | Failed | Skipped | Executed |
| --- | ---: | ---: | ---: | ---: | --- |
| Vitest (Unit, Characterization & Integration + Axe) | 33 | 33 | 0 | 0 | Yes |
| Playwright (End-to-End + Axe Accessibility) | 8 | 8 | 0 | 0 | Yes |
| **Combined Total** | **41** | **41** | **0** | **0** | - |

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
| Statements | 822 | 1023 | 80.35% |
| Branches | 684 | 948 | 72.15% |
| Functions | 145 | 219 | 66.21% |
| Lines | 795 | 966 | 82.29% |

## Vitest Suites Breakdown

- `tests\characterization\characterization.test.ts` — 13/13 passed (0 failed, 0 skipped)
- `tests\integration\appFlows.test.tsx` — 4/4 passed (0 failed, 0 skipped)
- `tests\unit\nluAndBackend.test.ts` — 8/8 passed (0 failed, 0 skipped)
- `tests\unit\riskEngine.test.ts` — 5/5 passed (0 failed, 0 skipped)
- `tests\unit\speechService.test.ts` — 3/3 passed (0 failed, 0 skipped)

## Playwright E2E Cases

- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (3915ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Full Voice-First Journey: Hinglish Speech -> Edit -> Clarify -> Confirm -> Risk -> Trusted Contact Reject -> Reload Persistence + Accessibility`: **passed** (2468ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (968ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Low-risk English flow & Prompt-Injection Bypass Rejection`: **passed** (1272ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1611ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Emergency Preconfigured Hospital Pathway & Family Limits Settings`: **passed** (1736ms)
- [chromium] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Upload Voice Note attaches audio player and runs accessibility check`: **passed** (1129ms)
- [mobile] `safedecision.spec.ts > SafeDecision End-to-End User Journeys > Upload Voice Note attaches audio player and runs accessibility check`: **passed** (1241ms)

## Failure Details

No test failures recorded in this run.
