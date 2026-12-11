import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeCursor, isHealthError } from '@healthspec/core';
import { HC_BACKGROUND_PERMISSION, HC_HISTORY_PERMISSION, HealthConnectProvider } from '../src/HealthConnectProvider.js';
import { FakeHealthConnect } from './fakes.js';

const code = (c: string) => (e: unknown) => isHealthError(e) && e.code === c;
const T0 = Date.parse('2026-08-21T00:00:00.000Z');
const at = (h: number) => new Date(T0 + h * 3_600_000).toISOString();
const day = { start: new Date(T0), end: new Date(at(24)) };

test('availability gates calls with a readable message', async () => {
  const fake = new FakeHealthConnect();
  fake.status = 'not_installed';
  const p = new HealthConnectProvider(fake);
  assert.equal(await p.availability(), 'not_installed');
  await assert.rejects(p.read('steps', day), (e: unknown) => isHealthError(e) && e.code === 'NOT_AVAILABLE' && /not installed/.test(e.message));
  await p.openInstaller();
  assert.ok(fake.calls.some((c) => c.fn === 'openInstaller'));
});

test('capabilities and permissions follow the Health Connect mapping', async () => {
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake);
  const caps = p.capabilities();
  assert.ok(caps.types.includes('hrv_rmssd') && !caps.types.includes('hrv_sdnn'));
  const res = await p.requestPermissions({ read: ['steps', 'heart_rate'], write: ['weight'], background: true, history: true });
  const asked = fake.calls.find((c) => c.fn === 'requestPermissions')!.args[0] as string[];
  assert.deepEqual(asked.sort(), ['android.permission.health.READ_HEART_RATE', 'android.permission.health.READ_STEPS', HC_BACKGROUND_PERMISSION, HC_HISTORY_PERMISSION, 'android.permission.health.WRITE_WEIGHT'].sort());
  assert.deepEqual(res.read, { steps: 'granted', heart_rate: 'granted' });
  assert.deepEqual(res.write, { weight: 'granted' });
  assert.deepEqual(res.capabilities, { background: 'granted', history: 'granted' });
  const later = await p.getPermissions(['steps', 'weight']);
  assert.deepEqual(later.read, { steps: 'granted', weight: 'denied' });
  assert.deepEqual(later.write, { steps: 'denied', weight: 'granted' });
  await assert.rejects(p.requestPermissions({ read: ['hrv_sdnn'] }), code('NOT_SUPPORTED'));
});

test('requestPermissions asks only for what is missing, and shows no dialog when nothing is', async () => {
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake);
  await p.requestPermissions({ read: ['steps'] });
  const asks = () => fake.calls.filter((c) => c.fn === 'requestPermissions').map((c) => c.args[0] as string[]);
  assert.deepEqual(asks(), [['android.permission.health.READ_STEPS']]);
  const again = await p.requestPermissions({ read: ['steps'] });
  assert.equal(asks().length, 1);
  assert.deepEqual(again.read, { steps: 'granted' });
  await p.requestPermissions({ read: ['steps', 'heart_rate'] });
  assert.deepEqual(asks()[1], ['android.permission.health.READ_HEART_RATE']);
});

test('read adds the type and forwards filters', async () => {
  const fake = new FakeHealthConnect();
  fake.add('steps', { start: at(9), end: at(10), value: { count: 500 }, zoneOffset: '+09:00' });
  fake.add('steps', { start: at(10), end: at(11), value: { count: 20 }, source: { app: { id: 'com.example.app' }, recordingMethod: 'manual' } });
  const p = new HealthConnectProvider(fake);
  const all = await p.read('steps', day);
  assert.equal(all.length, 2);
  assert.deepEqual([all[0]!.type, all[0]!.value.count, all[0]!.zoneOffset, all[0]!.id], ['steps', 500, '+09:00', 'hc-1']);
  const auto = await p.read('steps', { ...day, sources: { excludeManual: true }, limit: 5, order: 'desc' });
  assert.equal(auto.length, 1);
  const opts = fake.calls.at(-1)!.args[1] as { excludeManual?: boolean; limit?: number; ascending: boolean };
  assert.deepEqual([opts.excludeManual, opts.limit, opts.ascending], [true, 5, false]);
});

test('aggregate forwards zone, bucket and field', async () => {
  const fake = new FakeHealthConnect();
  fake.aggregateResponse = [{ start: day.start.toISOString(), end: day.end.toISOString(), value: 42 }];
  const p = new HealthConnectProvider(fake);
  const out = await p.aggregate('blood_pressure', { ...day, fn: 'avg', bucket: 'day', zone: 'Asia/Seoul', field: 'diastolicMmHg' });
  assert.equal(out[0]!.value, 42);
  const opts = fake.calls.at(-1)!.args[1] as { zone: string; bucket?: string; field?: string; fn: string };
  assert.deepEqual([opts.zone, opts.bucket, opts.field, opts.fn], ['Asia/Seoul', 'day', 'diastolicMmHg', 'avg']);
  await assert.rejects(p.aggregate('steps', { ...day, fn: 'avg' }), code('NOT_SUPPORTED'));
});

test('write validates first, then inserts the whole batch in one atomic call', async () => {
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake);
  const out = await p.write([
    { type: 'weight', start: at(7), end: at(7), value: { kilograms: 70 }, source: { recordingMethod: 'automatic', device: { type: 'scale' } } },
    { type: 'steps', start: at(8), end: at(9), value: { count: 100 } },
    { type: 'heart_rate', start: at(20), end: at(20), value: { bpm: 61 }, zoneOffset: '+09:00' },
  ]);
  const inserts = fake.calls.filter((c) => c.fn === 'insertRecords');
  assert.equal(inserts.length, 1, 'one native call for every type');
  const payload = inserts[0]!.args[0] as Array<{ type: string; recordingMethod: string; zoneOffset?: string; device?: { type?: string } }>;
  assert.deepEqual(payload.map((r) => [r.type, r.recordingMethod, r.zoneOffset, r.device?.type]), [['weight', 'automatic', undefined, 'scale'], ['steps', 'manual', undefined, undefined], ['heart_rate', 'manual', '+09:00', undefined]]);
  assert.deepEqual(out.map((r) => r.type), ['weight', 'steps', 'heart_rate']);
  assert.ok(out.every((r) => r.id.startsWith('hc-') && r.source.app?.id === 'com.example.app'));
  assert.ok(out[2]!.id.endsWith('#0'), 'a written series sample carries the id a read returns');
  assert.equal(out[0]!.source.device?.type, 'scale');

  fake.calls.length = 0;
  await assert.rejects(p.write([{ type: 'weight', start: at(7), end: at(7), value: { kilograms: 70 } }, { type: 'steps', start: at(8), end: at(9), value: { count: -5 } }]), code('INVALID_ARGUMENT'));
  assert.equal(fake.calls.filter((c) => c.fn === 'insertRecords').length, 0, 'an invalid record stops the batch before the platform is called');
});

test('device features gate types and capabilities', async () => {
  const fake = new FakeHealthConnect();
  fake.deviceFeatures = { ...fake.deviceFeatures, SKIN_TEMPERATURE: false, PERSONAL_HEALTH_RECORD: false, READ_HEALTH_DATA_IN_BACKGROUND: false };
  const p = new HealthConnectProvider(fake);
  const caps = p.capabilities();
  assert.ok(!caps.types.includes('skin_temperature') && !caps.types.includes('clinical_immunization'));
  assert.ok(caps.types.includes('mindfulness_session'));
  assert.equal(caps.background, false);
  assert.equal(caps.history, true);
  await assert.rejects(p.read('skin_temperature', day), code('NOT_SUPPORTED'));
  await assert.rejects(p.requestPermissions({ read: ['steps'], background: true }), code('NOT_SUPPORTED'));
});

test('aggregate rejects a field the type does not have', async () => {
  const p = new HealthConnectProvider(new FakeHealthConnect());
  await assert.rejects(p.aggregate('nutrition', { ...day, fn: 'sum', field: 'kilojoules' }), code('INVALID_ARGUMENT'));
});

test('changes: snapshot honours the history window, deltas carry deletes, expired tokens reject', async (t) => {
  t.mock.method(Date, 'now', () => T0 + 12 * 3_600_000);
  const fake = new FakeHealthConnect();
  fake.add('weight', { start: at(7), end: at(7), value: { kilograms: 70 } });
  const p = new HealthConnectProvider(fake);
  const before = Date.now();
  const snap = await p.changes('weight');
  assert.equal(snap.snapshot, true);
  assert.equal(snap.upserts.length, 1);
  const readOpts = fake.calls.find((c) => c.fn === 'readRecords')!.args[1] as { start: string };
  assert.ok(Math.abs(Date.parse(readOpts.start) - (before - 30 * 86_400_000)) < 5_000, 'no history permission → 30-day window');
  assert.equal(decodeCursor(snap.cursor, 'google').t, 'weight:1');

  fake.add('weight', { start: at(8), end: at(8), value: { kilograms: 71 } });
  fake.remove('weight', 'hc-1');
  const delta = await p.changes('weight', { cursor: snap.cursor });
  assert.equal(delta.snapshot, false);
  assert.deepEqual(delta.upserts.map((r) => r.id), ['hc-2']);
  assert.deepEqual(delta.deletes, ['hc-1']);

  fake.expiredTokens.add(decodeCursor(delta.cursor, 'google').t);
  await assert.rejects(p.changes('weight', { cursor: delta.cursor }), code('CURSOR_EXPIRED'));

  fake.granted.add(HC_HISTORY_PERMISSION);
  await p.changes('weight');
  const full = fake.calls.filter((c) => c.fn === 'readRecords').at(-1)!.args[1] as { start: string };
  assert.equal(Date.parse(full.start), 0, 'history permission → since the epoch');
});

test('subscribe polls getChanges and reports changed types', async () => {
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake, { pollIntervalMs: 5 });
  const events: string[][] = [];
  const off = p.subscribe(['steps', 'weight'], (e) => events.push(e.types));
  await new Promise((r) => setTimeout(r, 15));
  fake.add('steps', { start: at(1), end: at(2), value: { count: 1 } });
  await new Promise((r) => setTimeout(r, 30));
  off();
  assert.ok(events.length >= 1 && events.every((e) => e.length === 1 && e[0] === 'steps'), JSON.stringify(events));
  const count = fake.calls.length;
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(fake.calls.length, count, 'no polling after unsubscribe');
});

test('Batch A types are declared; exercise_route is reached only through a dedicated operation', async () => {
  const p = new HealthConnectProvider(new FakeHealthConnect());
  const caps = p.capabilities();
  for (const t of ['menstruation_flow', 'menstruation_period', 'ovulation_test', 'cervical_mucus', 'basal_metabolic_rate', 'body_water_mass', 'bone_mass', 'speed', 'power', 'steps_cadence', 'elevation_gained'] as const) {
    assert.ok(caps.types.includes(t), t);
  }
  assert.ok(!caps.types.includes('exercise_route') && !caps.types.includes('basal_energy'));
  await assert.rejects(p.read('exercise_route', day), code('NOT_SUPPORTED'));
  const res = await p.requestPermissions({ read: ['menstruation_flow', 'menstruation_period'], write: ['exercise_route'] }).catch((e: unknown) => e);
  assert.ok(isHealthError(res) && res.code === 'NOT_SUPPORTED', 'route permissions are not requested through the generic path yet');
});

test('Personal Health Record types, routes, readById, settings and revocation', async () => {
  const fake = new FakeHealthConnect();
  fake.medical.set('clinical_immunization', [
    {
      id: 'ds1/1/imm-1',
      resourceType: 'Immunization',
      fhirVersion: 'R4',
      dataSourceId: 'ds1',
      fhir: JSON.stringify({ resourceType: 'Immunization', id: 'imm-1', status: 'completed', occurrenceDateTime: at(3), vaccineCode: { coding: [{ display: 'Influenza' }] } }),
    },
    { id: 'ds1/1/imm-2', resourceType: 'Immunization', fhirVersion: 'R4', dataSourceId: 'ds1', fhir: JSON.stringify({ resourceType: 'Immunization', occurrenceDateTime: '2019' }) },
  ]);
  fake.add('exercise_session', { id: 'sess-1', start: at(7), end: at(8), value: { activity: 'running' } });
  fake.routes.set('sess-1', [{ time: at(7), latitude: 37.5, longitude: 127 }, { time: at(8), latitude: 37.51, longitude: 127.01, altitudeMeters: 12 }]);
  const p = new HealthConnectProvider(fake);
  const caps = p.capabilities();
  assert.ok(caps.types.includes('clinical_immunization') && caps.types.includes('clinical_visit') && !caps.types.includes('clinical_coverage'));
  assert.ok(!caps.profile && caps.routes && caps.revokePermissions);
  const vaccines = await p.read('clinical_immunization', day);
  assert.equal(vaccines.length, 1, 'the resource dated 2019 is outside the range');
  const [vaccine] = vaccines;
  assert.equal(vaccine!.type, 'clinical_immunization');
  assert.equal(vaccine!.start, at(3), 'the envelope date comes from the FHIR resource');
  assert.equal(vaccine!.value.displayName, 'Influenza');
  assert.equal((vaccine!.value.fhir as { status: string }).status, 'completed');
  assert.equal(fake.calls.at(-1)!.args[0], 'clinical_immunization', 'the Kotlin module resolves spec type ids');
  const older = await p.read('clinical_immunization', { start: new Date(0), end: new Date(T0) });
  assert.equal(older[0]!.start, '2019-01-01T00:00:00.000Z');
  await assert.rejects(p.changes('clinical_immunization'), code('NOT_SUPPORTED'));
  assert.throws(() => p.subscribe(['clinical_immunization'], () => {}), code('NOT_SUPPORTED'));
  const route = await p.readRoute('sess-1');
  assert.equal(route?.value.points[1]!.altitudeMeters, 12);
  assert.equal(await p.readRoute('sess-2'), undefined);
  assert.equal((await p.readById('exercise_session', 'sess-1'))?.value.activity, 'running');
  assert.equal(await p.readById('exercise_session', 'sess-9'), undefined);
  const [hr] = await p.write([{ type: 'heart_rate', start: at(5), end: at(5), value: { bpm: 70 } }]);
  assert.equal((await p.readById('heart_rate', hr!.id))?.value.bpm, 70);
  assert.equal(fake.calls.at(-1)!.args[1], hr!.id, 'series ids reach the native module intact');
  await p.openSettings();
  await p.requestPermissions({ read: ['steps'] });
  await p.revokePermissions();
  assert.deepEqual((await p.getPermissions(['steps'])).read, { steps: 'denied' });
  await assert.rejects(p.requestPermissions({ read: ['steps'], write: ['clinical_immunization'] }), code('NOT_SUPPORTED'));
});

test("source filters: 'self' becomes this app's package; excludeApps leaves apps out", async () => {
  const fake = new FakeHealthConnect();
  fake.add('steps', { start: at(9), end: at(10), value: { count: 1200 }, source: { app: { id: 'com.example.watch' }, recordingMethod: 'automatic' } });
  fake.add('steps', { start: at(10), end: at(11), value: { count: 50 }, source: { app: { id: 'com.example.app' }, recordingMethod: 'manual' } });
  const p = new HealthConnectProvider(fake);
  await p.requestPermissions({ read: ['steps'] });
  const mine = await p.read('steps', { ...day, sources: { apps: ['self'] } });
  assert.deepEqual(mine.map((r) => r.value.count), [50]);
  const others = await p.read('steps', { ...day, sources: { excludeApps: ['self'] } });
  assert.deepEqual(others.map((r) => r.value.count), [1200]);
  const opts = fake.calls.filter((c) => c.fn === 'readRecords').map((c) => c.args[1]);
  assert.deepEqual(opts[0], { start: day.start.toISOString(), end: at(24), ascending: true, apps: ['com.example.app'] });
  assert.deepEqual((opts[1] as { excludeApps?: string[] }).excludeApps, ['com.example.app']);
  await p.aggregate('steps', { ...day, fn: 'sum', sources: { excludeApps: ['com.example.watch'] } });
  const agg = fake.calls.find((c) => c.fn === 'aggregate')!.args[1] as { excludeApps?: string[] };
  assert.deepEqual(agg.excludeApps, ['com.example.watch']);
});

test('permissionRequestStatus compares the request with what is granted', async () => {
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake);
  assert.equal(await p.permissionRequestStatus({ read: ['steps'] }), 'should_request');
  assert.equal(fake.calls.filter((c) => c.fn === 'requestPermissions').length, 0);
  await p.requestPermissions({ read: ['steps'] });
  assert.equal(await p.permissionRequestStatus({ read: ['steps'] }), 'unnecessary');
  assert.equal(await p.permissionRequestStatus({ read: ['steps'], write: ['weight'] }), 'should_request');
});

test('planned exercise: gated by the device feature, written and read back in spec shape', async () => {
  const fake = new FakeHealthConnect();
  fake.deviceFeatures = { ...fake.deviceFeatures, PLANNED_EXERCISE: false };
  assert.ok(!new HealthConnectProvider(fake).capabilities().types.includes('planned_exercise_session'));
  const on = new FakeHealthConnect();
  const p = new HealthConnectProvider(on);
  assert.ok(p.capabilities().write.includes('planned_exercise_session'));
  await p.requestPermissions({ read: ['planned_exercise_session'], write: ['planned_exercise_session'] });
  const plan = {
    activity: 'running',
    title: 'Intervals',
    blocks: [{ repetitions: 4, steps: [{ activity: 'running', phase: 'active', goal: { type: 'distance', meters: 400 }, targets: [{ type: 'heart_rate', minBpm: 150, maxBpm: 170 }] }] }],
  } as const;
  await p.write([{ type: 'planned_exercise_session', start: at(18), end: at(19), value: plan }]);
  const sent = on.calls.find((c) => c.fn === 'insertRecords')!.args[0] as Array<{ type: string; value: unknown }>;
  assert.equal(sent[0]!.type, 'planned_exercise_session');
  assert.deepEqual(sent[0]!.value, plan);
  await assert.rejects(p.write([{ type: 'planned_exercise_session', start: at(18), end: at(19), value: { activity: 'running', blocks: [{ repetitions: 0, steps: [] }] } as never }]), code('INVALID_ARGUMENT'));
  const asked = on.calls.find((c) => c.fn === 'requestPermissions')!.args[0] as string[];
  assert.deepEqual([...asked].sort(), ['android.permission.health.READ_PLANNED_EXERCISE', 'android.permission.health.WRITE_PLANNED_EXERCISE']);
});

test('changes: limit bounds the native pages one call reads, and resuming skips nothing', async (t) => {
  t.mock.method(Date, 'now', () => T0 + 12 * 3_600_000);
  const fake = new FakeHealthConnect();
  fake.pageSize = 2;
  const p = new HealthConnectProvider(fake);
  let cursor = (await p.changes('weight')).cursor;
  for (let h = 0; h < 7; h++) fake.add('weight', { start: at(h), end: at(h), value: { kilograms: 60 + h } });
  fake.remove('weight', 'hc-3');

  const ids: string[] = [];
  const deletes: string[] = [];
  const sizes: number[] = [];
  for (;;) {
    const page = await p.changes('weight', { cursor, limit: 1 });
    sizes.push(page.upserts.length + page.deletes.length);
    ids.push(...page.upserts.map((r) => r.id));
    deletes.push(...page.deletes);
    assert.equal(page.snapshot, false);
    cursor = page.cursor;
    if (!page.hasMore) break;
  }
  assert.deepEqual(sizes, [2, 2, 2, 2], 'one native page per call: a page is never split, the budget is checked between pages');
  assert.deepEqual(ids, ['hc-1', 'hc-2', 'hc-3', 'hc-4', 'hc-5', 'hc-6', 'hc-7']);
  assert.deepEqual(deletes, ['hc-3']);
  const last = fake.calls.filter((c) => c.fn === 'getChanges').at(-1)!.args[2];
  assert.deepEqual(last, { limit: 1 });

  const none = await p.changes('weight', { cursor });
  assert.deepEqual([none.upserts.length, none.deletes.length, none.hasMore], [0, 0, false]);
});

test('changes: a snapshot with limit reads one native page per call and continues the same snapshot', async (t) => {
  t.mock.method(Date, 'now', () => T0 + 12 * 3_600_000);
  const fake = new FakeHealthConnect();
  for (let h = 0; h < 5; h++) fake.add('weight', { start: at(h), end: at(h), value: { kilograms: 60 + h } });
  const p = new HealthConnectProvider(fake);
  const pages: string[][] = [];
  let res = await p.changes('weight', { limit: 2 });
  pages.push(res.upserts.map((r) => r.id));
  const token = decodeCursor(res.cursor, 'google').t;
  fake.add('weight', { start: at(9), end: at(9), value: { kilograms: 80 } }); // written while the snapshot is paged
  while (res.hasMore) {
    assert.equal(res.snapshot, true);
    res = await p.changes('weight', { cursor: res.cursor, limit: 2 });
    pages.push(res.upserts.map((r) => r.id));
    assert.equal(decodeCursor(res.cursor, 'google').t, token, 'the changes token taken before the first page is kept');
  }
  assert.equal(res.snapshot, true);
  assert.equal(decodeCursor(res.cursor, 'google').s, undefined, 'the last page ends the snapshot');
  assert.deepEqual(pages.flat().slice(0, 5), ['hc-1', 'hc-2', 'hc-3', 'hc-4', 'hc-5']);
  assert.equal(fake.calls.filter((c) => c.fn === 'getChangesToken').length, 1);

  const delta = await p.changes('weight', { cursor: res.cursor });
  assert.deepEqual(delta.upserts.map((r) => r.id), ['hc-6'], 'the write made during the snapshot arrives as a delta');
});

test('changes: series samples keep distinct ids, and a parent deletion names the native record', async (t) => {
  t.mock.method(Date, 'now', () => T0 + 12 * 3_600_000);
  const fake = new FakeHealthConnect();
  const p = new HealthConnectProvider(fake);
  const { cursor } = await p.changes('heart_rate');
  // HeartRateRecord hc-hr with two samples, flattened as Serialization.toJson does (SPEC §5.3).
  fake.add('heart_rate', { id: 'hc-hr#0', start: at(1), end: at(1), value: { bpm: 61 } });
  fake.add('heart_rate', { id: 'hc-hr#1', start: at(2), end: at(2), value: { bpm: 62 } });
  fake.remove('heart_rate', 'hc-hr');
  const delta = await p.changes('heart_rate', { cursor });
  assert.deepEqual(delta.upserts.map((r) => r.id), ['hc-hr#0', 'hc-hr#1']);
  assert.deepEqual(delta.deletes, ['hc-hr']);
});

test('changes: sleep sessions arrive whole, with their stages, in snapshots and deltas', async (t) => {
  t.mock.method(Date, 'now', () => T0 + 12 * 3_600_000);
  const fake = new FakeHealthConnect();
  const stages = [
    { stage: 'light', start: at(1), end: at(2) },
    { stage: 'deep', start: at(2), end: at(3) },
  ];
  fake.add('sleep_session', { start: at(1), end: at(3), value: { stages } });
  const p = new HealthConnectProvider(fake);
  const snap = await p.changes('sleep_session', { limit: 1 });
  assert.deepEqual(snap.upserts.map((r) => r.value.stages.length), [2]);
  fake.add('sleep_session', { start: at(4), end: at(6), value: { stages } });
  const delta = await p.changes('sleep_session', { cursor: snap.cursor });
  assert.deepEqual(delta.upserts.map((r) => [r.id, r.value.stages.length]), [['hc-2', 2]]);
});
