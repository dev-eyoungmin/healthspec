/**
 * The hooks, rendered. They are most of the API an app actually types, and the bugs they can have — a stale
 * response overwriting a newer one, a setState after unmount, two syncs sharing a cursor — only appear when
 * something renders them.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement, type ReactNode } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { HealthStore, MockProvider, type AggregateQuery, type AggregateResult, type ChangeSet, type Provider, type ReadQuery } from '@healthspec/core';
import type { HealthRecordOf } from '@healthspec/schema';
import { useHealthAggregate, useHealthChanges, useHealthPermissions, useHealthQuery } from '../src/hooks.js';

const NOW = Date.parse('2026-08-21T10:00:00Z');
const DAY = 86_400_000;
const range = { start: new Date(NOW - DAY), end: new Date(NOW) };

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

/** Renders a hook with props, records every state it went through, and can re-render it with new props. */
function renderHook<P, T>(hook: (props: P) => T, initial: P) {
  const states: T[] = [];
  const Probe = ({ props }: { props: P }): ReactNode => {
    states.push(hook(props));
    return null;
  };
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(createElement(Probe, { props: initial }));
  });
  const wait = async (ms: number) => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  };
  return {
    states,
    latest: () => states[states.length - 1] as T,
    settle: () => wait(0),
    wait,
    rerender: (props: P) => act(() => renderer.update(createElement(Probe, { props }))),
    unmount: () => act(() => renderer.unmount()),
  };
}

const store = (options: ConstructorParameters<typeof MockProvider>[0] = {}) => new HealthStore(new MockProvider({ now: () => NOW, seed: 5, days: 3, ...options }));

test('useHealthQuery loads, exposes errors as HealthError, and refetches', async () => {
  const s = store();
  await s.requestPermissions({ read: ['steps'] });
  const hook = renderHook(() => useHealthQuery('steps', range, { store: s }), null);
  assert.equal(hook.latest().loading, true);
  await hook.settle();
  assert.ok((hook.latest().data?.length ?? 0) > 0);
  assert.equal(hook.latest().error, undefined);

  const denied = store({ permissionPolicy: 'deny', platform: 'android' });
  const failing = renderHook(() => useHealthQuery('steps', range, { store: denied }), null);
  await failing.settle();
  assert.equal(failing.latest().error?.code, 'PERMISSION_DENIED');
  assert.equal(failing.latest().data, undefined);
  hook.unmount();
  failing.unmount();
});

test('a slow earlier query never overwrites a newer one', async () => {
  const s = store();
  await s.requestPermissions({ read: ['steps', 'weight'] });
  const provider = s.provider as Provider;
  const read = provider.read.bind(provider);
  const delays: Record<string, number> = { steps: 30, weight: 0 };
  // The first query answers last, as a wide range would on a device.
  provider.read = (async (type, query) => {
    await new Promise((resolve) => setTimeout(resolve, delays[type] ?? 0));
    return read(type, query);
  }) as Provider['read'];

  const hook = renderHook((type: 'steps' | 'weight') => useHealthQuery(type, range, { store: s }), 'steps');
  hook.rerender('weight');
  await hook.wait(60);
  const data = hook.latest().data ?? [];
  assert.ok(
    data.every((record) => record.type === 'weight'),
    `expected only weight records, got ${[...new Set(data.map((r) => r.type))].join(', ')}`,
  );
  hook.unmount();
});

test('useHealthAggregate buckets, and useHealthPermissions reports what was granted', async () => {
  const s = store();
  await s.requestPermissions({ read: ['steps'] });
  const aggregate = renderHook(() => useHealthAggregate('steps', { ...range, fn: 'sum', bucket: 'day', zone: 'UTC' }, { store: s }), null);
  await aggregate.settle();
  assert.equal(aggregate.latest().data?.length, 2);
  aggregate.unmount();

  const permissions = renderHook(() => useHealthPermissions({ read: ['steps'], write: ['weight'] }, { store: s, auto: true }), null);
  await permissions.settle();
  assert.equal(permissions.latest().data?.read.steps, 'unknown', 'the mock follows HealthKit semantics by default');
  assert.equal(permissions.latest().data?.write.weight, 'granted');
  permissions.unmount();
});

test('useHealthChanges keeps its cursor, and overlapping syncs do not repeat changes', async () => {
  const mock = new MockProvider({ now: () => NOW, seed: false });
  const s = new HealthStore(mock);
  await s.requestPermissions({ read: ['weight'], write: ['weight'] });
  const hook = renderHook(() => useHealthChanges('weight', { store: s }), null);
  await act(async () => {
    await hook.latest().sync();
  });
  const first = hook.latest().cursor;
  assert.ok(first, 'a snapshot returns a cursor');

  const [written] = await s.write([{ type: 'weight', start: '2026-08-21T09:00:00Z', end: '2026-08-21T09:00:00Z', value: { kilograms: 70 } }]);
  let both: Array<string[]> = [];
  await act(async () => {
    // Two syncs started together must not both report the same record.
    const results = await Promise.all([hook.latest().sync(), hook.latest().sync()]);
    both = results.map((r) => r.upserts.map((u) => u.id));
  });
  assert.deepEqual(both[0], [written!.id]);
  assert.deepEqual(both[1], [], 'the second sync resumes from the cursor the first returned');
  assert.notEqual(hook.latest().cursor, first, 'the cursor advances');
  hook.unmount();
});

test('a response arriving after unmount is dropped', async () => {
  const s = store();
  await s.requestPermissions({ read: ['steps'] });
  const provider = s.provider as Provider;
  const read = provider.read.bind(provider);
  provider.read = (async (type, query) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    return read(type, query);
  }) as Provider['read'];
  const hook = renderHook(() => useHealthQuery('steps', range, { store: s }), null);
  hook.unmount();
  const renders = hook.states.length;
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 40));
  });
  assert.equal(hook.states.length, renders, 'no state update after unmount');
});

test('disabling a read clears loading and ignores its pending response', async () => {
  const s = store();
  await s.requestPermissions({ read: ['weight'] });
  const pending = deferred<HealthRecordOf<'weight'>[]>();
  s.provider.read = (() => pending.promise) as Provider['read'];
  const hook = renderHook((query: ReadQuery | null) => useHealthQuery('weight', query, { store: s }), range);
  assert.equal(hook.latest().loading, true);
  hook.rerender(null);
  assert.equal(hook.latest().loading, false);
  assert.equal(hook.latest().data, undefined);
  await act(async () => { pending.resolve([]); });
  assert.equal(hook.latest().data, undefined, 'a disabled query must not accept an earlier response');
  hook.unmount();
});

test('disabling an aggregate clears loading and ignores its pending response', async () => {
  const s = store();
  await s.requestPermissions({ read: ['steps'] });
  const pending = deferred<AggregateResult[]>();
  s.provider.aggregate = () => pending.promise;
  const query: AggregateQuery = { ...range, fn: 'sum' };
  const hook = renderHook((q: AggregateQuery | null) => useHealthAggregate('steps', q, { store: s }), query);
  hook.rerender(null);
  assert.equal(hook.latest().loading, false);
  await act(async () => { pending.resolve([]); });
  assert.equal(hook.latest().data, undefined);
  hook.unmount();
});

test('changes start a fresh snapshot when the type or store changes', async () => {
  const first = store({ seed: false });
  const second = store({ seed: false });
  for (const s of [first, second]) {
    await s.requestPermissions({ read: ['weight', 'steps'], write: ['weight', 'steps'] });
    await s.write([
      { type: 'weight', start: range.start.toISOString(), end: range.start.toISOString(), value: { kilograms: 70 } },
      { type: 'steps', start: range.start.toISOString(), end: range.end.toISOString(), value: { count: 100 } },
    ]);
  }
  const hook = renderHook((props: { type: 'weight' | 'steps'; store: HealthStore }) => useHealthChanges(props.type, { store: props.store }), { type: 'weight', store: first });
  await act(async () => { await hook.latest().sync(); });
  assert.equal(hook.latest().data?.upserts[0]?.type, 'weight');
  hook.rerender({ type: 'steps', store: first });
  assert.equal(hook.latest().cursor, undefined);
  assert.equal(hook.latest().data, undefined);
  await act(async () => { await hook.latest().sync(); });
  assert.equal(hook.latest().data?.snapshot, true);
  assert.equal(hook.latest().data?.upserts[0]?.type, 'steps');
  hook.rerender({ type: 'steps', store: second });
  assert.equal(hook.latest().cursor, undefined);
  await act(async () => { await hook.latest().sync(); });
  assert.equal(hook.latest().data?.snapshot, true);
  assert.equal(hook.latest().data?.upserts.length, 1);
  hook.unmount();
});

test('a pending sync cannot update a new type or supply its cursor', async () => {
  const s = store({ seed: false });
  await s.requestPermissions({ read: ['weight', 'steps'] });
  const pending = deferred<ChangeSet<'weight'>>();
  const snapshot = await s.changes('weight');
  const changes = s.provider.changes.bind(s.provider);
  const cursors: unknown[] = [];
  s.provider.changes = (async (type, options) => {
    if (type === 'weight') return pending.promise;
    cursors.push(options?.cursor);
    return changes(type, options);
  }) as Provider['changes'];
  const hook = renderHook((type: 'weight' | 'steps') => useHealthChanges(type, { store: s }), 'weight');
  let old!: Promise<ChangeSet<'weight' | 'steps'>>;
  await act(async () => { old = hook.latest().sync(); });
  hook.rerender('steps');
  await act(async () => { await hook.latest().sync(); });
  const cursor = hook.latest().cursor;
  await act(async () => { pending.resolve(snapshot); await old; });
  assert.equal(hook.latest().cursor, cursor);
  assert.deepEqual(cursors, [undefined]);
  assert.equal(hook.latest().data?.cursor, cursor);
  hook.unmount();
});

test('changing the supplied cursor resets a changes hook without remounting', async () => {
  const s = store({ seed: false });
  await s.requestPermissions({ read: ['weight'], write: ['weight'] });
  const before = await s.changes('weight');
  await s.write([{ type: 'weight', start: range.start.toISOString(), end: range.start.toISOString(), value: { kilograms: 70 } }]);
  const hook = renderHook((cursor: typeof before.cursor | undefined) => useHealthChanges('weight', { store: s, ...(cursor ? { cursor } : {}) }), undefined);
  await act(async () => { await hook.latest().sync(); });
  assert.equal(hook.latest().data?.snapshot, true);
  hook.rerender(before.cursor);
  assert.equal(hook.latest().cursor, before.cursor);
  assert.equal(hook.latest().data, undefined);
  await act(async () => { await hook.latest().sync(); });
  assert.equal(hook.latest().data?.snapshot, false);
  assert.equal(hook.latest().data?.upserts.length, 1);
  hook.unmount();
});

test('a pending sync from another store cannot overwrite the current store', async () => {
  const first = store({ seed: false });
  const second = store({ seed: false });
  await first.requestPermissions({ read: ['weight'] });
  await second.requestPermissions({ read: ['weight'] });
  const snapshot = await first.changes('weight');
  const pending = deferred<ChangeSet<'weight'>>();
  first.provider.changes = (() => pending.promise) as Provider['changes'];
  const hook = renderHook((s: HealthStore) => useHealthChanges('weight', { store: s }), first);
  let old!: Promise<ChangeSet<'weight'>>;
  await act(async () => { old = hook.latest().sync(); });
  hook.rerender(second);
  await act(async () => { await hook.latest().sync(); });
  const data = hook.latest().data;
  await act(async () => { pending.resolve(snapshot); await old; });
  assert.equal(hook.latest().data, data);
  assert.equal(hook.latest().cursor, data?.cursor);
  hook.unmount();
});
