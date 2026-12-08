import { File, Paths } from 'expo-file-system';
import { runConformanceSuite } from '@healthspec/conformance';
import { isHealthError, type HealthStore, type HealthType } from '@healthspec/expo';
import { TYPE_MAPPINGS, validateRecord } from '@healthspec/schema';
import { TYPE_EXAMPLES } from '@healthspec/schema/examples';

/**
 * Self-test for a device run without anyone tapping through the app: `scripts/device-ios.ts` opens
 * `healthspec-example://selftest?run=<id>`, the app runs the checks below against the real health store, and
 * writes the result to Documents/selftest.json, which the script copies back from the device.
 *
 * - the conformance suite, read-only for every type the app reads and with writes for every type it writes;
 * - every record the store holds for those types over the last 30 days, against the type's JSON Schema;
 * - source filtering, and that another app's record cannot be deleted.
 *
 * Writes add a record and delete it again; nothing the self-test writes is left behind.
 */
export const SELFTEST_FILE = 'selftest.json';
export { selfTestRun, summarize, type SelfTestResult } from './selftest-result';
import { LOG_TAG, SELFTEST_READ, SELFTEST_WRITE, type Check, type SelfTestResult } from './selftest-result';


const DAY = 86_400_000;
const message = (e: unknown) => (isHealthError(e) ? `${e.code}: ${e.message}` : String(e));

type Outcome = string | void | { skip: string };

async function check(checks: Check[], id: string, body: () => Promise<Outcome>): Promise<void> {
  try {
    const out = await body();
    if (out && typeof out === 'object') checks.push({ id, status: 'skipped', detail: out.skip });
    else checks.push({ id, status: 'passed', ...(out ? { detail: out } : {}) });
  } catch (e) {
    checks.push({ id, status: 'failed', detail: message(e) });
  }
}

/** Every record of `type` in the last 30 days, validated against its schema. */
async function realDataMatchesSchema(store: HealthStore, type: HealthType, now: number): Promise<Outcome> {
  const records = await store.read(type, { start: new Date(now - 30 * DAY), end: new Date(now) });
  if (records.length === 0) return { skip: 'no records in the last 30 days' };
  const invalid = records.map((r) => ({ id: r.id, issues: validateRecord(r) })).filter((r) => r.issues.length > 0);
  if (invalid.length > 0) {
    const first = invalid[0]!;
    throw new Error(`${invalid.length}/${records.length} invalid; ${first.id}: ${first.issues.map((i) => `${i.path} ${i.message}`).join('; ')}`);
  }
  return `${records.length} records valid`;
}

/** A record we write is found when filtering by our app and absent when filtering by another. Returns our app id. */
async function sourceFilter(store: HealthStore, type: HealthType, now: number): Promise<string> {
  const startMs = Math.floor((now - 3 * 3_600_000) / 1000) * 1000;
  const endMs = TYPE_MAPPINGS[type].kind === 'sample' ? startMs : startMs + 60_000;
  const start = new Date(startMs).toISOString();
  const end = new Date(endMs).toISOString();
  const value = TYPE_EXAMPLES[type][0] ?? {};
  const [written] = await store.write([{ type, start, end, value, source: { recordingMethod: 'manual' } } as never]);
  if (!written) throw new Error('write returned no record');
  try {
    const app = written.source.app?.id;
    if (!app) throw new Error('the written record has no source.app');
    const window = { start: new Date(startMs - 60_000), end: new Date(endMs + 60_000) };
    const ours = await store.read(type, { ...window, sources: { apps: [app] } });
    if (!ours.some((r) => r.id === written.id)) throw new Error(`filtering by ${app} did not return the record`);
    if (ours.some((r) => r.source.app?.id !== app)) throw new Error(`filtering by ${app} returned another app's record`);
    const others = await store.read(type, { ...window, sources: { apps: ['com.example.not-this-app'] } });
    if (others.some((r) => r.id === written.id)) throw new Error('filtering by another app returned our record');
    return app;
  } finally {
    await store.delete({ type, ids: [written.id] });
  }
}

/**
 * Records this app wrote in the last year. The example app writes only test data, so anything here is left over
 * from a self-test that failed half-way (or from the conformance suite's old placement of nested timestamps):
 * report it and delete it.
 */
async function leftovers(store: HealthStore, own: string | undefined, types: HealthType[], now: number): Promise<Outcome> {
  if (!own) return { skip: 'our app id is unknown (the source filter check failed)' };
  const found: string[] = [];
  for (const type of types) {
    const records = await store.read(type, { start: new Date(now - 365 * DAY), end: new Date(now), sources: { apps: [own] } });
    if (records.length === 0) continue;
    await store.delete({ type, ids: records.map((r) => r.id) });
    found.push(`${type} ×${records.length} (${records[0]!.start.slice(0, 10)})`);
  }
  return found.length ? `deleted ${found.join(', ')}` : 'none';
}

/** Deleting a record another app wrote rejects with PERMISSION_DENIED (SPEC §7). */
async function foreignDeleteRejects(store: HealthStore, own: string | undefined, now: number): Promise<Outcome> {
  if (!own) return { skip: 'our app id is unknown (the source filter check failed)' };
  for (const type of SELFTEST_READ) {
    const records = await store.read(type, { start: new Date(now - 30 * DAY), end: new Date(now), limit: 200 });
    const foreign = records.find((r) => r.source.app?.id && r.source.app.id !== own);
    if (!foreign) continue;
    try {
      await store.delete({ type, ids: [foreign.id] });
    } catch (e) {
      if (isHealthError(e) && e.code === 'PERMISSION_DENIED') return `${type} from ${foreign.source.app?.id}: PERMISSION_DENIED`;
      throw new Error(`expected PERMISSION_DENIED, got ${message(e)}`);
    }
    throw new Error(`deleting ${type} ${foreign.id} from ${foreign.source.app?.id} resolved — another app's record may be gone`);
  }
  return { skip: "no other app's records in the last 30 days" };
}

export async function runSelfTest(store: HealthStore, run: string): Promise<SelfTestResult> {
  const result: SelfTestResult = {
    run,
    provider: store.id,
    availability: 'unknown',
    startedAt: new Date().toISOString(),
    finishedAt: '',
    suites: [],
    checks: [],
  };
  try {
    result.availability = await store.availability();
    if (result.availability === 'available') {
      // The first run on a device (and the first after the type list changes) shows the permission sheet.
      await store.requestSupportedPermissions({ read: SELFTEST_READ, write: SELFTEST_WRITE });
      const caps = store.capabilities();
      const reads = SELFTEST_READ.filter((t) => caps.types.includes(t));
      const writes = SELFTEST_WRITE.filter((t) => caps.write.includes(t));

      for (const type of reads)
        result.suites.push({ type, readOnly: true, report: await runConformanceSuite(store.provider, { readOnly: true, readableType: type }) });
      for (const type of writes)
        result.suites.push({ type, readOnly: false, report: await runConformanceSuite(store.provider, { readOnly: false, readableType: type, writableType: type }) });

      const now = Date.now();
      for (const type of reads) await check(result.checks, `real-data-schema:${type}`, () => realDataMatchesSchema(store, type, now));
      let own: string | undefined;
      const filterType = writes.includes('weight') ? 'weight' : writes[0];
      if (filterType) {
        await check(result.checks, `source-filter:${filterType}`, async () => {
          own = await sourceFilter(store, filterType, now);
          return `filtered by ${own}`;
        });
      }
      await check(result.checks, 'test-leftovers-cleaned', () => leftovers(store, own, writes, Date.now()));
      await check(result.checks, 'foreign-delete-rejects', () => foreignDeleteRejects(store, own, now));
    }
  } catch (e) {
    result.error = message(e);
  }
  result.finishedAt = new Date().toISOString();

  const file = new File(Paths.document, SELFTEST_FILE);
  file.create({ overwrite: true });
  await file.write(JSON.stringify(result, null, 2));

  // Android: a release build cannot hand the file to adb, so scripts/device-android.ts reads it from logcat.
  const json = JSON.stringify(result);
  const size = 3000;
  const parts = Math.ceil(json.length / size);
  for (let i = 0; i < parts; i++) console.log(`${LOG_TAG} ${run} ${i + 1}/${parts} ${json.slice(i * size, (i + 1) * size)}`);
  return result;
}
