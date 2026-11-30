import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

interface VitestAssertionResult {
  ancestorTitles: string[];
  fullName: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending' | 'todo';
  title: string;
  duration?: number;
  failureMessages?: string[];
}

interface VitestSuiteResult {
  name: string;
  status: string;
  assertionResults: VitestAssertionResult[];
}

interface VitestJsonReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  numTodoTests: number;
  success: boolean;
  startTime: number;
  testResults: VitestSuiteResult[];
}

interface CoverageMetric {
  total: number;
  covered: number;
  skipped: number;
  pct: number;
}

interface CoverageSummary {
  total?: {
    lines: CoverageMetric;
    statements: CoverageMetric;
    functions: CoverageMetric;
    branches: CoverageMetric;
  };
}

interface PlaywrightSpecResult {
  status: 'expected' | 'unexpected' | 'flaky' | 'skipped';
  duration: number;
  errors?: Array<{ message?: string }>;
}

interface PlaywrightSuite {
  title: string;
  specs?: Array<{
    title: string;
    tests?: Array<{
      projectName?: string;
      results?: PlaywrightSpecResult[];
    }>;
  }>;
  suites?: PlaywrightSuite[];
}

interface PlaywrightJsonReport {
  suites?: PlaywrightSuite[];
  stats?: {
    expected?: number;
    unexpected?: number;
    skipped?: number;
    flaky?: number;
    duration?: number;
  };
}

interface PipelineChecks {
  dependencyAudit?: { exitCode: number; summary: string };
  typecheck?: { exitCode: number; summary: string };
  lint?: { exitCode: number; summary: string };
  build?: { exitCode: number; summary: string };
}

function readJsonIfExists<T>(filePath: string): T | null {
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return null;
  }
}

function collectPlaywrightCases(
  suites: PlaywrightSuite[] = [],
  prefix = '',
): Array<{
  title: string;
  project: string;
  status: string;
  durationMs: number;
  error?: string;
}> {
  const out: Array<{
    title: string;
    project: string;
    status: string;
    durationMs: number;
    error?: string;
  }> = [];

  for (const s of suites) {
    const label = prefix ? `${prefix} > ${s.title}` : s.title;
    for (const spec of s.specs ?? []) {
      for (const t of spec.tests ?? []) {
        const lastRes = t.results?.[t.results.length - 1];
        out.push({
          title: `${label} > ${spec.title}`,
          project: t.projectName ?? 'default',
          status: lastRes?.status ?? 'unknown',
          durationMs: Math.round(lastRes?.duration ?? 0),
          error: lastRes?.errors?.map((e) => e.message).filter(Boolean).join('; '),
        });
      }
    }
    if (s.suites) {
      out.push(...collectPlaywrightCases(s.suites, label));
    }
  }
  return out;
}

const rootDir = process.cwd();
const vitestReport = readJsonIfExists<VitestJsonReport>(
  path.join(rootDir, 'coverage', 'vitest-results.json'),
);
const coverageSummary = readJsonIfExists<CoverageSummary>(
  path.join(rootDir, 'coverage', 'coverage-summary.json'),
);
const playwrightReport = readJsonIfExists<PlaywrightJsonReport>(
  path.join(rootDir, 'test-results', 'playwright-results.json'),
);
const pipelineChecks = readJsonIfExists<PipelineChecks>(
  path.join(rootDir, 'reports', 'pipeline-status.json'),
);

const pwCases = collectPlaywrightCases(playwrightReport?.suites ?? []);
const pwPassed = pwCases.filter(
  (c) => c.status === 'expected' || c.status === 'passed',
).length;
const pwFailed = pwCases.filter(
  (c) => c.status === 'unexpected' || c.status === 'failed' || c.status === 'timedOut',
).length;
const pwSkipped = pwCases.filter((c) => c.status === 'skipped').length;

const vitestTotals = {
  total: vitestReport?.numTotalTests ?? 0,
  passed: vitestReport?.numPassedTests ?? 0,
  failed: vitestReport?.numFailedTests ?? 0,
  skipped: (vitestReport?.numPendingTests ?? 0) + (vitestReport?.numTodoTests ?? 0),
};

const vitestFailures =
  vitestReport?.testResults.flatMap((suite) =>
    suite.assertionResults
      .filter((a) => a.status === 'failed')
      .map((a) => ({
        suite: path.relative(rootDir, suite.name),
        test: a.fullName,
        messages: a.failureMessages ?? [],
      })),
  ) ?? [];

const pwFailures = pwCases.filter(
  (c) => c.status === 'unexpected' || c.status === 'failed' || c.status === 'timedOut',
);

const consolidated = {
  generatedAt: new Date().toISOString(),
  environment: {
    nodeVersion: process.version,
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    cwd: rootDir,
  },
  pipelineChecks: pipelineChecks ?? {},
  vitest: {
    executed: Boolean(vitestReport),
    totals: vitestTotals,
    suites:
      vitestReport?.testResults.map((s) => ({
        file: path.relative(rootDir, s.name),
        status: s.status,
        total: s.assertionResults.length,
        passed: s.assertionResults.filter((a) => a.status === 'passed').length,
        failed: s.assertionResults.filter((a) => a.status === 'failed').length,
        skipped: s.assertionResults.filter(
          (a) => a.status === 'skipped' || a.status === 'pending' || a.status === 'todo',
        ).length,
      })) ?? [],
    failures: vitestFailures,
  },
  coverage: coverageSummary?.total ?? null,
  playwright: {
    executed: Boolean(playwrightReport),
    totals: {
      total: pwCases.length,
      passed: pwPassed,
      failed: pwFailed,
      skipped: pwSkipped,
    },
    cases: pwCases,
    failures: pwFailures,
  },
  overallTotals: {
    total: vitestTotals.total + pwCases.length,
    passed: vitestTotals.passed + pwPassed,
    failed: vitestTotals.failed + pwFailed,
    skipped: vitestTotals.skipped + pwSkipped,
  },
};

const reportsDir = path.join(rootDir, 'reports');
fs.mkdirSync(reportsDir, { recursive: true });

// 1. Machine-readable JSON
fs.writeFileSync(
  path.join(reportsDir, 'test-report.json'),
  JSON.stringify(consolidated, null, 2),
  'utf8',
);

// 2. Human-readable Markdown
const cov = consolidated.coverage;
const mdLines: string[] = [
  '# SafeDecision Verification & Test Report',
  '',
  `- **Generated At:** ${consolidated.generatedAt}`,
  `- **Node.js:** ${consolidated.environment.nodeVersion}`,
  `- **OS / Arch:** ${consolidated.environment.platform}`,
  '',
  '## Overall Automated Test Summary',
  '',
  '| Suite | Total | Passed | Failed | Skipped | Executed |',
  '| --- | ---: | ---: | ---: | ---: | --- |',
  `| Vitest (Unit, Characterization & Integration + Axe) | ${vitestTotals.total} | ${vitestTotals.passed} | ${vitestTotals.failed} | ${vitestTotals.skipped} | ${consolidated.vitest.executed ? 'Yes' : 'No'} |`,
  `| Playwright (End-to-End + Axe Accessibility) | ${pwCases.length} | ${pwPassed} | ${pwFailed} | ${pwSkipped} | ${consolidated.playwright.executed ? 'Yes' : 'No'} |`,
  `| **Combined Total** | **${consolidated.overallTotals.total}** | **${consolidated.overallTotals.passed}** | **${consolidated.overallTotals.failed}** | **${consolidated.overallTotals.skipped}** | - |`,
  '',
  '## Quality Gate Checks',
  '',
  '| Check | Exit Code | Summary |',
  '| --- | ---: | --- |',
];

for (const [key, val] of Object.entries(consolidated.pipelineChecks)) {
  if (val) {
    mdLines.push(`| ${key} | ${val.exitCode} | ${val.summary} |`);
  }
}

mdLines.push('', '## Code Coverage (Vitest V8)', '');
if (cov) {
  mdLines.push(
    '| Metric | Covered | Total | Percentage |',
    '| --- | ---: | ---: | ---: |',
    `| Statements | ${cov.statements.covered} | ${cov.statements.total} | ${cov.statements.pct}% |`,
    `| Branches | ${cov.branches.covered} | ${cov.branches.total} | ${cov.branches.pct}% |`,
    `| Functions | ${cov.functions.covered} | ${cov.functions.total} | ${cov.functions.pct}% |`,
    `| Lines | ${cov.lines.covered} | ${cov.lines.total} | ${cov.lines.pct}% |`,
  );
} else {
  mdLines.push('Coverage summary not available.');
}

mdLines.push('', '## Vitest Suites Breakdown', '');
for (const suite of consolidated.vitest.suites) {
  mdLines.push(
    `- \`${suite.file}\` — ${suite.passed}/${suite.total} passed (${suite.failed} failed, ${suite.skipped} skipped)`,
  );
}

mdLines.push('', '## Playwright E2E Cases', '');
if (pwCases.length === 0) {
  mdLines.push('Playwright report not available or 0 cases executed.');
} else {
  for (const c of pwCases) {
    mdLines.push(`- [${c.project}] \`${c.title}\`: **${c.status}** (${c.durationMs}ms)`);
  }
}

mdLines.push('', '## Failure Details', '');
if (vitestFailures.length === 0 && pwFailures.length === 0) {
  mdLines.push('No test failures recorded in this run.');
} else {
  for (const f of vitestFailures) {
    mdLines.push(`- **Vitest Failure** (${f.suite} — ${f.test}): ${f.messages.join(' | ')}`);
  }
  for (const f of pwFailures) {
    mdLines.push(`- **Playwright Failure** (${f.project} — ${f.title}): ${f.error ?? 'Unknown error'}`);
  }
}

fs.writeFileSync(path.join(reportsDir, 'test-report.md'), `${mdLines.join('\n')}\n`, 'utf8');

// 3. Browser-viewable HTML
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SafeDecision Verification Report</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 980px; margin: 2rem auto; padding: 0 1rem; color: #1c1917; background: #fafaf9; }
    h1, h2 { color: #0f4c5c; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 1rem; margin: 1rem 0 2rem; }
    .card { background: #fff; border: 1px solid #e7e5e4; border-radius: 12px; padding: 1rem; }
    .num { font-size: 2rem; font-weight: 800; }
    table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; margin-bottom: 1.5rem; }
    th, td { border: 1px solid #e7e5e4; padding: 0.6rem 0.8rem; text-align: left; }
    th { background: #f5f5f4; }
    .ok { color: #047857; font-weight: 700; }
    .bad { color: #be123c; font-weight: 700; }
  </style>
</head>
<body>
  <h1>SafeDecision Verification &amp; Test Report</h1>
  <p><strong>Generated:</strong> ${escapeHtml(consolidated.generatedAt)} | <strong>Node:</strong> ${escapeHtml(consolidated.environment.nodeVersion)} | <strong>OS:</strong> ${escapeHtml(consolidated.environment.platform)}</p>

  <div class="cards">
    <div class="card"><div>Total Tests</div><div class="num">${consolidated.overallTotals.total}</div></div>
    <div class="card"><div>Passed</div><div class="num ok">${consolidated.overallTotals.passed}</div></div>
    <div class="card"><div>Failed</div><div class="num ${consolidated.overallTotals.failed > 0 ? 'bad' : 'ok'}">${consolidated.overallTotals.failed}</div></div>
    <div class="card"><div>Lines Coverage</div><div class="num">${cov ? `${cov.lines.pct}%` : 'N/A'}</div></div>
  </div>

  <h2>Quality Gate Checks</h2>
  <table>
    <thead><tr><th>Check</th><th>Exit Code</th><th>Summary</th></tr></thead>
    <tbody>
      ${Object.entries(consolidated.pipelineChecks)
        .map(
          ([k, v]) =>
            `<tr><td>${escapeHtml(k)}</td><td class="${v?.exitCode === 0 ? 'ok' : 'bad'}">${v?.exitCode ?? '-'}</td><td>${escapeHtml(v?.summary ?? '')}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>

  <h2>Vitest Suites</h2>
  <table>
    <thead><tr><th>Suite</th><th>Total</th><th>Passed</th><th>Failed</th><th>Skipped</th></tr></thead>
    <tbody>
      ${consolidated.vitest.suites
        .map(
          (s) =>
            `<tr><td>${escapeHtml(s.file)}</td><td>${s.total}</td><td class="ok">${s.passed}</td><td class="${s.failed > 0 ? 'bad' : ''}">${s.failed}</td><td>${s.skipped}</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>

  <h2>Playwright E2E Cases</h2>
  <table>
    <thead><tr><th>Project</th><th>Case</th><th>Status</th><th>Duration</th></tr></thead>
    <tbody>
      ${pwCases
        .map(
          (c) =>
            `<tr><td>${escapeHtml(c.project)}</td><td>${escapeHtml(c.title)}</td><td class="${c.status === 'expected' || c.status === 'passed' ? 'ok' : 'bad'}">${escapeHtml(c.status)}</td><td>${c.durationMs}ms</td></tr>`,
        )
        .join('')}
    </tbody>
  </table>
</body>
</html>`;

fs.writeFileSync(path.join(reportsDir, 'test-report.html'), html, 'utf8');
console.log('Generated reports/test-report.{json,md,html}');
