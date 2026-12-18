---
name: healthspec
description: Read and write Apple HealthKit and Android Health Connect data in an Expo or React Native app with @healthspec/expo — permissions, the config plugin, reads, aggregates, writes, incremental sync, background delivery and tests. Use whenever an app needs steps, heart rate, sleep, workouts, weight or any other health data, or when code imports @healthspec/expo or @healthspec/core.
---

# HealthSpec (`@healthspec/expo`)

One API over Apple HealthKit (iOS) and Android Health Connect. Same calls, same record shapes, same units on both
platforms; where the platforms differ, the difference is declared and queryable, not hidden.

Docs: https://dev-eyoungmin.github.io/healthspec/ · Type ids with fields and units: [types.md](types.md)

## Rules

1. **Use HealthSpec type ids**, snake_case: `steps`, `heart_rate`, `sleep_session`, `weight`. Never
   `HKQuantityTypeIdentifierStepCount` or `StepsRecord`. Look ids up in [types.md](types.md); do not invent them.
2. **Declare every type in the config plugin** before requesting it. The plugin writes the HealthKit entitlement,
   usage strings and Health Connect permissions. A type missing there cannot be granted on Android.
3. **Values are already in canonical units** — kilograms, meters, kilocalories, percent 0–100, seconds for
   durations. Do not convert from pounds or fractions. Convert for display with `units` from `@healthspec/schema`.
4. **iOS never reveals read permission.** Every read status on iOS is `'unknown'`, permanently (Apple's privacy
   rule); a denied read just returns no data. Do not treat `'unknown'` as an error, loop on `requestPermissions`,
   or tell the user access was denied. Ask once (`permissionRequestStatus` is `'should_request'` only before the
   first prompt) and show an empty state with a button calling `store.openSettings()`.
5. **Check support instead of `Platform.OS`.** `store.supportedTypes(types)`, `store.support(type)` and
   `store.capabilities()` say what this device can do. Unsupported types reject with `NOT_SUPPORTED`.
6. **It needs a development build.** In Expo Go the native module is absent and `HealthStore.default()` uses
   mock data (`store.id === 'mock'`). Do not tell the user their data is wrong when it is the mock.
7. **Every rejection is a `HealthError`** with a `code`. Branch on the code, not on message text.
8. **Do not hand-edit native projects** (`Info.plist`, `AndroidManifest.xml`, entitlements). Change the plugin
   options and run `npx expo prebuild` again.

## Setup

```sh
npx expo install @healthspec/expo
```

`app.json`:

```json
{
  "expo": {
    "plugins": [
      ["@healthspec/expo", {
        "read": ["steps", "heart_rate", "sleep_session"],
        "write": ["weight"],
        "healthShareUsageDescription": "Reads your activity to show daily progress.",
        "healthUpdateUsageDescription": "Saves the weight you enter.",
        "privacyPolicyUrl": "https://example.com/privacy"
      }]
    ]
  }
}
```

- Usage descriptions must say what *this* app does; App Review rejects generic text.
- `privacyPolicyUrl` (https): Health Connect links to it from its permission screen. Android 16 revokes health
  permissions from apps without one.
- `background: true` for HealthKit background delivery / Health Connect background reads; `history: true` to read
  Health Connect data older than 30 days before the first grant.

Then `npx expo prebuild` and `npx @healthspec/cli doctor`, which reports what App Review or Play Console would
reject. Without `ios/` and `android/` (EAS builds) it checks only the plugin options: usage descriptions and
`privacyPolicyUrl`.

## Permissions and availability

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();

const availability = await store.availability(); // never prompts
if (availability === 'not_installed' || availability === 'update_required') {
  await store.openInstaller(); // Android: Health Connect missing or too old
} else if (availability === 'available') {
  // Asks only for the types this device supports, so one call works on both platforms.
  const result = await store.requestSupportedPermissions({ read: ['steps', 'heart_rate'], write: ['weight'] });
  result.read.steps; // 'granted' | 'denied' | 'unknown' — always 'unknown' for iOS reads
}

// Would asking show a prompt? Never prompts itself. Use it to decide whether to show an explainer first.
const status = await store.permissionRequestStatus({ read: ['steps'] }); // 'should_request' | 'unnecessary' | 'unknown'
```

## Reading

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();
const end = new Date();
const start = new Date(end.getTime() - 7 * 86_400_000);

const beats = await store.read('heart_rate', { start, end, order: 'desc', limit: 100 });
beats[0]?.value.bpm; // typed per type id

const latest = await store.readLatest('weight');
latest?.value.kilograms;

// Sources: drop manual entries, keep or drop apps. 'self' is this app.
await store.read('steps', { start, end, sources: { excludeManual: true, excludeApps: ['self'] } });
```

- `start` and `end` are required (`Date` or ISO string). Records overlapping the range are returned.
- Health Connect series (heart rate, cadence, power, speed, skin temperature) are flattened to one record per
  sample with id `<recordId>#<index>`.
- For long ranges use `readChunks(store, type, query)` — it yields a window at a time.

## Aggregating

Prefer `aggregate` over summing `read` results: platform aggregates de-duplicate overlapping sources (phone and
watch both counting steps).

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();
const end = new Date();
const start = new Date(end.getTime() - 7 * 86_400_000);

const days = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
days.map((d) => d.value ?? 0); // null = no data in that bucket, not zero

const heart = await store.aggregateMany('heart_rate', { start, end, bucket: 'day', fns: ['avg', 'min', 'max'] });
heart[0]?.values.max;
```

- `fn`: `sum`, `avg`, `min`, `max`, `count`, `duration` (seconds) — each type lists the ones it allows.
- `bucket`: `hour`, `day`, `week`, `month`. On iOS buckets use the device time zone; another `zone` rejects with
  `NOT_SUPPORTED`.

## Writing and deleting

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();
const now = new Date().toISOString();
const halfHourAgo = new Date(Date.now() - 1_800_000).toISOString();

const [saved] = await store.write([{ type: 'weight', start: now, end: now, value: { kilograms: 72.4 } }]);
await store.write([{ type: 'exercise_session', start: halfHourAgo, end: now, value: { activity: 'running' } }]);

if (saved) await store.delete({ type: 'weight', ids: [saved.id] });
```

- Records take ISO 8601 strings for `start` and `end` (queries accept `Date` too).
- Writes are validated against the spec first; a bad value rejects with `INVALID_ARGUMENT` before reaching the
  platform.
- Only this app's records can be deleted; another app's id rejects with `PERMISSION_DENIED`.
- Some types are read-only on a platform (see [types.md](types.md)); writing them rejects with `NOT_SUPPORTED`.

## Keeping a copy in sync

Use cursors, not repeated full reads.

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HealthStore, syncTypes } from '@healthspec/expo';

const store = HealthStore.default();

await syncTypes({
  store,
  storage: AsyncStorage,
  types: ['steps', 'sleep_session'],
  limit: 500, // optional budget per batch; keeps background runs short
  onBatch: async ({ type, upserts, deletes, resynced }) => {
    if (resynced) await db.deleteAllOf(type); // first batch of a full snapshot: start the mirror over
    await db.apply(type, upserts, deletes);
  },
});
```

- The cursor is saved only after `onBatch` resolves, so a crash repeats a batch instead of losing it. Make
  `onBatch` idempotent (upsert by `id`).
- Handle `resynced`. A cursor can expire (`CURSOR_EXPIRED`; Health Connect tokens last about 30 days).
- Background windows are short: pass `limit` (and `maxBatches` to cap batches per type per run;
  `report.incomplete` lists types that stopped early and resume next run). `limit` is a budget, not an exact
  size. Calling `store.changes(type, { cursor, limit })` directly, loop while `hasMore` and save the cursor after
  each page.
- Health Connect series ids are `<recordId>#<n>`. A deletion arrives as `<recordId>`: delete it and every
  `<recordId>#*`. An updated record arrives with all its remaining samples: replace its `<recordId>#*` rows.
- Live updates: `store.subscribe(types, handler)`. On iOS with `background: true` this also registers background
  delivery; return a promise from the handler and HealthKit waits for it (about 25 s) before suspending the app.
  Health Connect has no push: `subscribe` polls while the app runs; for background work call
  `store.sync(type, cursor)` from a periodic task.

## React hooks

```tsx
import { useHealthAggregate, useHealthPermissions, useHealthQuery } from '@healthspec/expo';

const end = new Date();
const start = new Date(end.getTime() - 86_400_000);

export function useToday() {
  const { request } = useHealthPermissions({ read: ['steps', 'heart_rate'] });
  const { data: steps } = useHealthAggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
  const { data: beats, loading, error } = useHealthQuery('heart_rate', { start, end }, { live: true });
  return { request, steps, beats, loading, error };
}
```

Memoize `start`/`end` inside components; a new `Date` each render refetches. Pass `null` as the query to pause.

## Errors

```ts
import { HealthStore, isHealthError } from '@healthspec/expo';

const store = HealthStore.default();
try {
  await store.read('hrv_sdnn', { start: '2026-01-01T00:00:00Z', end: '2026-01-02T00:00:00Z' });
} catch (e) {
  if (isHealthError(e) && e.code === 'NOT_SUPPORTED') {
    store.support('hrv_sdnn').counterparts; // e.g. hrv_rmssd on Android — related, not interchangeable
  } else {
    throw e;
  }
}
```

| Code | Meaning | Do |
|---|---|---|
| `NOT_AVAILABLE` | no HealthKit / Health Connect | check `availability()`, offer `openInstaller()` |
| `NOT_SUPPORTED` | type or operation absent on this device | hide the feature; `support(type)` |
| `PERMISSION_DENIED` | definite denial (Android), or another app's record | explain, `openSettings()` |
| `CURSOR_EXPIRED` | sync cursor too old | full resync (`syncTypes` does it) |
| `INVALID_ARGUMENT` | bad range, value or option | fix the call |
| `RATE_LIMITED` | Health Connect quota | back off and retry later |
| `PLATFORM_ERROR` | anything else from the platform | log `cause`, retry |

## Tests

```ts
import { HealthStore, MockProvider } from '@healthspec/core';

const store = new HealthStore(new MockProvider({ platform: 'android', seed: 42, days: 10 }));
const denied = new HealthStore(new MockProvider({ platform: 'ios', permissionPolicy: 'deny' }));
const missing = new HealthStore(new MockProvider({ availability: 'not_installed' }));
```

`MockProvider` mirrors the platform it imitates (its types and optional operations), so tests catch a type that
one platform lacks. Inject the store into components instead of calling `HealthStore.default()` inside them, or
call `setDefaultStore(() => store)` in test setup.

## Beyond the spec

- iOS extras: `store.getProfile()` (sex, birth date, blood type), `store.readRoute(sessionId)`,
  `store.preferredUnits(types)`, background delivery management (`backgroundDeliveryTypes`,
  `disableBackgroundDelivery`, `disableAllBackgroundDelivery`).
- A HealthKit quantity or category type the spec does not model: `store.requestRawPermissions([identifier])` then
  `store.readRaw({ identifier, start, end, unit })`. Platform values and units, no validation, iOS only. Prefer a
  spec type whenever [types.md](types.md) has one.
