import { File, Paths } from 'expo-file-system';
import { runConformanceSuite, type ConformanceReport } from '@healthspec/conformance';
import { isHealthError, type HealthStore } from '@healthspec/expo';

/**
 * Self-test for a device run without anyone tapping through the app: `scripts/device-ios.ts` opens
 * `healthspec-example://selftest?run=<id>`, the app runs the conformance suite read-only and then with writes,
 * and writes the reports to Documents/selftest.json, which the script copies back from the device.
 */
export const SELFTEST_FILE = 'selftest.json';

export interface SelfTestResult {
  run: string;
  provider: string;
  availability: string;
  startedAt: string;
  finishedAt: string;
  readOnly?: ConformanceReport;
  writes?: ConformanceReport;
  error?: string;
}

/** The run id when `url` asks for a self-test, otherwise null. */
export function selfTestRun(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = /^[\w.+-]+:\/\/selftest(?:\?(.*))?$/.exec(url);
  if (!match) return null;
  return new URLSearchParams(match[1] ?? '').get('run') ?? 'manual';
}

export async function runSelfTest(store: HealthStore, run: string): Promise<SelfTestResult> {
  const result: SelfTestResult = {
    run,
    provider: store.id,
    availability: 'unknown',
    startedAt: new Date().toISOString(),
    finishedAt: '',
  };
  try {
    result.availability = await store.availability();
    if (result.availability === 'available') {
      // The first run on a device shows the Health permission sheet; later runs return at once.
      await store.requestSupportedPermissions({ read: ['steps', 'weight'], write: ['weight'] });
      const options = { readableType: 'steps', writableType: 'weight' } as const;
      result.readOnly = await runConformanceSuite(store.provider, { ...options, readOnly: true });
      result.writes = await runConformanceSuite(store.provider, { ...options, readOnly: false });
    }
  } catch (e) {
    result.error = isHealthError(e) ? `${e.code}: ${e.message}` : String(e);
  }
  result.finishedAt = new Date().toISOString();

  const file = new File(Paths.document, SELFTEST_FILE);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(result, null, 2));
  return result;
}
