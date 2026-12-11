# Keeping a copy of the data in sync

An app that shows a chart can read a range whenever it renders. An app that mirrors health data to a database
or a server needs to know what *changed* — and to survive expired cursors, interrupted batches and a user who
deletes a record two weeks later.

That is what `changes()` and cursors are for (SPEC §8.1), and `syncTypes` is the loop around them.

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HealthStore, syncTypes } from '@healthspec/expo';

const TYPES = ['steps', 'heart_rate', 'sleep_session'] as const;

export async function sync() {
  const store = HealthStore.default();
  const report = await syncTypes({
    store,
    storage: AsyncStorage, // anything with getItem/setItem
    types: [...TYPES],
    onBatch: async ({ type, upserts, deletes, resynced }) => {
      if (resynced) await db.deleteAllOf(type); // first batch of a full snapshot: start the mirror over
      await db.upsert(type, upserts);
      await db.delete(type, deletes);
    },
  });

  for (const { type, error } of report.failures) console.warn(`[sync] ${type} failed`, error);
  return report;
}
```

## What it guarantees

- **Deliveries are at least once.** A type's cursor is stored only after `onBatch` resolves. If the app is killed
  mid-batch, the same records arrive again on the next run, so `onBatch` must be idempotent — upsert by
  `record.id` and the repetition is harmless.
- **An expired cursor rebuilds the mirror.** Health Connect tokens expire after 30 days, and a HealthKit anchor
  is invalidated when the store is reset. `resynced: true` marks the first batch of a full snapshot; delete what
  you held for that type before applying it. With `limit`, the rest of the snapshot follows in batches with
  `resynced: false`.
- **One type's failure does not stop the others.** Failures are reported per type, with their cursors untouched.
- **Types this platform lacks are skipped**, so one declaration works on both (`report.skipped`).

## When to call it

| Moment | Why |
|---|---|
| App launch, after permissions are granted | catches everything written while the app was away |
| `AppState` returning to `active` | the platform wrote while the user was elsewhere |
| Inside `store.subscribe([...types], sync)` | the platform says something changed |
| From a background task | see below |

`subscribe` alone is not enough: HealthKit coalesces its notifications and Health Connect has no push at all.
Sync on launch and on foreground, and treat `subscribe` as an optimisation.

## In the background

**iOS.** Request `background: true` and set `background: true` in the config plugin. The module registers
background delivery and re-creates its observers while the app launches, so HealthKit can wake the app; your
`subscribe` handler then calls `sync()`.

**Android.** Health Connect has no push. Request `background: true` (that permission is
`READ_HEALTH_DATA_IN_BACKGROUND`) and schedule the work yourself, for example with
[`expo-background-task`](https://docs.expo.dev/versions/latest/sdk/background-task/):

```ts
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';

const TASK = 'healthspec-sync';

TaskManager.defineTask(TASK, async () => {
  const report = await sync();
  return report.failures.length ? BackgroundTask.BackgroundTaskResult.Failed : BackgroundTask.BackgroundTaskResult.Success;
});

await BackgroundTask.registerTaskAsync(TASK, { minimumInterval: 15 }); // minutes; the system decides when
```

Both platforms decide when background work actually runs, so a mirror should never assume a schedule — the
cursor is what makes a late sync correct rather than lossy.

## Fitting a short window

Background work gets seconds, not minutes, and after a long gap a type can have tens of thousands of changes
waiting. Without a budget, one `changes` call reads them all. Give `syncTypes` a budget:

```ts
const report = await syncTypes({
  store,
  storage: AsyncStorage,
  types: [...TYPES],
  limit: 500,     // about this many changes per batch
  maxBatches: 4,  // per type per run; the rest waits for the next run
  onBatch,
});
if (report.incomplete.length) {
  // Cursors are saved after every batch: the next run continues where this one stopped.
}
```

- `limit` is a budget for the work of one call, not an exact payload size (SPEC §8.1). Health Connect stops
  between change pages, so a batch holds at least one native page; a heart-rate record always arrives with all
  its samples. HealthKit stops after `limit` samples and deletions per HealthKit type.
- Every batch is stored before the next is read, so an interruption repeats at most one batch.
- The first snapshot is paged too. Only its first batch has `resynced: true`; records written while it is paged
  arrive afterwards as changes, sometimes in a snapshot page as well — upserting by id makes that harmless.

Calling `changes` yourself, follow `hasMore`:

```ts
let cursor = await loadCursor();
for (;;) {
  const page = await store.changes('heart_rate', { cursor, limit: 500 });
  await apply(page);
  cursor = page.cursor;
  await saveCursor(cursor);
  if (!page.hasMore) break;
}
```

## Reading history the first time

Health Connect only returns the last 30 days unless the user grants `history: true`
(`READ_HEALTH_DATA_HISTORY`); HealthKit has no such limit. The first `syncTypes` run therefore returns as much
history as the user has granted, and `store.support(type)` tells you what this platform can do before you ask.

A first sync of a dense type is large — a year of heart rate is hundreds of thousands of samples, and `read`
returns them in one array. When you are importing history rather than following changes, walk the range instead:

```ts
import { readChunks } from '@healthspec/expo';

for await (const page of readChunks(store, 'heart_rate', { start: new Date('2025-01-01'), end: new Date() })) {
  await db.insertMany('heart_rate', page); // one week at a time; records on a boundary arrive once
}
```

`window` sets the slice (7 days by default), `limit` stops the walk, and a `signal` stops it between windows when
the user leaves the screen.

## Series and derived records

Two shapes need care in a mirror, both specified (SPEC §5.3, §5.4):

- **Series** (Health Connect heart rate, cadence, power, speed, skin temperature) arrive as one record per
  sample with ids like `<recordId>#3`, so samples of one native record never collapse into one row. A deletion is
  reported as the record's id without a suffix: delete every row whose id starts with `<recordId>#`, plus the row
  with that exact id. An updated record arrives with *all* its remaining samples in one batch: replace the
  `<recordId>#*` rows you hold with them, so a sample removed by the update does not linger.
- **Derived sleep sessions** (HealthKit) are re-derived from their stage samples. A deleted stage has only a
  sample id, with no timestamp to locate the surviving stages after a restart. The Expo provider therefore
  invalidates the sleep cursor with `CURSOR_EXPIRED` when stages are deleted. `store.sync`, `syncTypes` and
  `useHealthChanges` automatically read a fresh snapshot; replace the type's previous records when
  `resynced` is true. Direct `changes` callers must handle `CURSOR_EXPIRED` by reading without a cursor.
  Providers that can resume without a full snapshot report deletions by *sample* id; drop the session that
  holds the deleted sample id and apply the upserts.

```ts
const seriesOf = (id: string) => id.replace(/#\d+$/, '');

onBatch: async ({ type, upserts, deletes, resynced }) => {
  if (resynced) await db.deleteAllOf(type);
  // An updated series record carries every remaining sample: drop the old ones first.
  const parents = new Set(upserts.filter((r) => r.id.includes('#')).map((r) => seriesOf(r.id)));
  for (const parent of parents) await db.deleteWhereIdOrSeriesOf(type, parent);
  await db.upsert(type, upserts);
  for (const id of deletes) await db.deleteWhereIdOrSeriesOf(type, id); // id = '<id>' or '<id>#<n>'
}
```

Sleep needs no such care on Health Connect: a `SleepSessionRecord` is one record, and its stages travel inside it
(`value.stages`), in reads and in change feeds alike.
