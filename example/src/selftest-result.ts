import type { ConformanceReport } from '@healthspec/conformance';
import type { HealthType } from '@healthspec/schema';

/** The self-test's types and report shape, free of native imports so Node scripts and tests can use them. */

/** Android: the report goes to logcat as `<LOG_TAG> <run> <i>/<n> <chunk>` lines (release builds cannot share files with adb). */
export const LOG_TAG = 'HEALTHSPEC_SELFTEST';

/** Must match the `@healthspec/expo` plugin options in app.json (test/selftest.test.ts checks). */
export const SELFTEST_READ: HealthType[] = ['steps', 'distance', 'active_energy', 'heart_rate', 'sleep_session', 'weight', 'exercise_session'];
export const SELFTEST_WRITE: HealthType[] = ['steps', 'distance', 'active_energy', 'heart_rate', 'sleep_session', 'weight', 'exercise_session'];

export interface SuiteRun {
  type: HealthType;
  readOnly: boolean;
  report: ConformanceReport;
}

export interface Check {
  id: string;
  status: 'passed' | 'failed' | 'skipped';
  detail?: string;
}

export interface SelfTestResult {
  run: string;
  provider: string;
  availability: string;
  startedAt: string;
  finishedAt: string;
  suites: SuiteRun[];
  checks: Check[];
  error?: string;
}

/** The run id when `url` asks for a self-test, otherwise null. */
export function selfTestRun(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /^[\w.+-]+:\/\/selftest(?:\?(.*))?$/.exec(url);
  if (!match) return null;
  return new URLSearchParams(match[1] ?? '').get('run') ?? 'manual';
}

/** Whether every suite is conformant and no check failed. */
export const selfTestPassed = (r: SelfTestResult): boolean =>
  !r.error && r.suites.length > 0 && r.suites.every((s) => s.report.conformant) && r.checks.every((c) => c.status !== 'failed');

/** One line for the screen. */
export function summarize(result: SelfTestResult): string {
  if (result.error) return result.error;
  const conformant = result.suites.filter((s) => s.report.conformant).length;
  const failed = result.checks.filter((c) => c.status === 'failed').length;
  return `${conformant}/${result.suites.length} suites conformant · ${failed === 0 ? 'no' : failed} failed checks`;
}

/** The report as terminal lines, for the device scripts. */
export function formatReport(r: SelfTestResult): string[] {
  const out = [`provider ${r.provider} · availability ${r.availability}`];
  if (r.error) out.push(`  ✖ ${r.error}`);
  for (const s of r.suites) {
    const rep = s.report;
    out.push(`  ${rep.conformant ? '✔' : '✖'} suite ${s.readOnly ? 'read-only  ' : 'with writes'} ${s.type.padEnd(17)} ${rep.passed} passed · ${rep.failed} failed · ${rep.skipped} skipped`);
    for (const x of rep.results.filter((x) => x.status === 'failed')) out.push(`      ✖ ${x.id} (${x.clause})${x.detail ? `: ${x.detail}` : ''}`);
  }
  for (const c of r.checks) out.push(`  ${c.status === 'passed' ? '✔' : c.status === 'failed' ? '✖' : '–'} ${c.id}${c.detail ? `: ${c.detail}` : ''}`);
  out.push(selfTestPassed(r) ? 'PASS' : 'FAIL');
  return out;
}
