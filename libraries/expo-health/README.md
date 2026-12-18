<p align="center"><img src="https://raw.githubusercontent.com/dev-eyoungmin/healthspec/main/.github/assets/logo.png" alt="HealthSpec" width="320"></p>

# @healthspec/expo

[![npm](https://img.shields.io/npm/v/@healthspec/expo?color=17634f)](https://www.npmjs.com/package/@healthspec/expo) [![CI](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml/badge.svg)](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml) [![license](https://img.shields.io/npm/l/@healthspec/expo?color=17634f)](https://github.com/dev-eyoungmin/healthspec/blob/main/LICENSE)

Apple HealthKit and Android Health Connect behind one spec-conformant API, for Expo and React Native (New
Architecture).

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default(); // Apple Health on iOS, Health Connect on Android, Mock in Expo Go / tests

await store.requestSupportedPermissions({ read: ['steps', 'heart_rate', 'sleep_session'], write: ['weight'] });

const end = new Date();
const start = new Date(end.getTime() - 7 * 86_400_000);

const daily = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
const [latest] = await store.read('heart_rate', { start, end, order: 'desc', limit: 1 });
const now = end.toISOString(); // records carry ISO strings
await store.write([{ type: 'weight', start: now, end: now, value: { kilograms: 72.4 } }]);
```

- The same record shape and units on both platforms: 184 health types, 38 of them on both.
- Mock data in Expo Go and in tests, so screens work without a device.
- The config plugin writes native permissions, entitlements and usage strings from the types you list.
- `store.support(type)` tells you what a platform lacks, and incremental sync delivers only what changed.

**Preview.** Features added since 0.2 are tested in CI but not yet on devices — see [status](#status).

## Install

```sh
npx expo install @healthspec/expo
```

Or with your package manager — `npx expo install` is preferred because it checks the version against your SDK:

```sh
npm install @healthspec/expo
pnpm add @healthspec/expo
yarn add @healthspec/expo
bun add @healthspec/expo
```

Requires Expo SDK 54+ (New Architecture), iOS 15.1+ and Android 8.0 (API 26)+. Real health data needs a
[development build](https://docs.expo.dev/develop/development-builds/introduction/); in Expo Go the store runs on
mock data. Step by step: the [installation guide](https://dev-eyoungmin.github.io/healthspec/guides/installation.html).

List the types your app uses in the config plugin. Native permissions, entitlements and usage descriptions are
derived from the spec, so nothing can be forgotten:

```json
{
  "expo": {
    "plugins": [
      ["@healthspec/expo", {
        "read": ["steps", "heart_rate", "sleep_session"],
        "write": ["weight"],
        "background": true,
        "history": true,
        "healthShareUsageDescription": "Reads your activity to show daily progress.",
        "healthUpdateUsageDescription": "Saves the weight you enter."
      }]
    ]
  }
}
```

| Option | Effect |
|---|---|
| `read`, `write` | type ids, or `"all"` · Health Connect `READ_*`/`WRITE_*` permissions |
| `background` | HealthKit background-delivery entitlement · `READ_HEALTH_DATA_IN_BACKGROUND` |
| `history` | `READ_HEALTH_DATA_HISTORY` (Health Connect limits reads to 30 days before the first grant without it) |
| `clinicalRecords` | HealthKit health-records entitlement and its usage description |
| `privacyPolicyUrl` | an `https://` page Health Connect opens when the user asks why the app wants health data. Android 16 revokes health permissions from apps with nothing to show there; without it, your main activity receives the rationale intent and must show the policy itself |
| `healthShareUsageDescription`, `healthUpdateUsageDescription`, `healthClinicalRecordsUsageDescription` | Info.plist strings — App Review expects them to say what *your* app does |

The plugin also raises Android's `minSdkVersion` to 26, adds the permission-rationale intent filter, the
Android 14 permission-usage activity alias and package visibility for Health Connect.

Then `npx expo prebuild` and check the result:

```sh
npx @healthspec/cli doctor
```

`doctor` reads the generated `ios/` and `android/` projects and reports anything App Review or Play Console would
reject, plus the checklist of what only the store consoles can check. Without them (EAS builds that do not commit
native folders) it checks the plugin options instead: usage descriptions and `privacyPolicyUrl`.

In Expo Go the native module is absent and `HealthStore.default()` falls back to `MockProvider` with seed data.
The mock mirrors the platform it runs on — its types and optional operations — so a screen that works in Expo Go
works on a device.

## With AI coding agents

The package ships an agent skill — rules, an example per operation, and every type id with its fields and units.
Copy it into the project so Claude Code and other agents use this API instead of guessing:

```sh
mkdir -p .claude/skills && cp -R node_modules/@healthspec/expo/skills/healthspec .claude/skills/
```

See the [guide](https://dev-eyoungmin.github.io/healthspec/guides/ai-agents.html).

## Keeping a copy in sync

```ts
import AsyncStorage from '@react-native-async-storage/async-storage';
import { syncTypes } from '@healthspec/expo';

const report = await syncTypes({
  store,
  storage: AsyncStorage,
  types: ['steps', 'sleep_session'],
  onBatch: async ({ type, upserts, deletes, resynced }) => {
    if (resynced) await db.deleteAllOf(type); // first batch of a full snapshot: start the mirror over
    await db.apply(type, upserts, deletes);
  },
});
```

A type's cursor is stored only after its batch is handled, so a crash repeats a batch rather than losing one.
For short background windows, pass `limit` (a per-batch budget) and `maxBatches`; a type cut off by the cap is
listed in `report.incomplete` and continues next run.
See the [incremental sync guide](https://dev-eyoungmin.github.io/healthspec/guides/incremental-sync.html), including background work on both
platforms.

For a wide range — importing history, not following it — `readChunks(store, type, query)` yields a window at a
time instead of one array with a year of samples in it.

## Hooks

```ts
const { request, data: permissions } = useHealthPermissions({ read: ['steps'] });
const { data: records, loading, error, refetch } = useHealthQuery('heart_rate', { start, end }, { live: true });
const { data: buckets } = useHealthAggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
const { sync, cursor } = useHealthChanges('weight', { cursor: savedCursor, live: true });
```

A hook applies only the response to its latest request, and `useHealthChanges` runs syncs one at a time.
Passing `null` to a query or aggregate hook clears its state and ignores pending results. Changing a changes
hook's type, store or supplied cursor starts a new sync context; without a supplied cursor it starts with a snapshot.

## What differs by platform

The API is identical; these behaviours are specified (see [SPEC.md](https://dev-eyoungmin.github.io/healthspec/spec.html)) rather than hidden.

- **Types.** `store.capabilities().types` lists what *this device* supports — HealthKit types newer than the OS,
  and Health Connect features the device lacks (skin temperature, mindfulness, planned exercise, Personal Health Record), are
  absent and reject with `NOT_SUPPORTED`. `store.support(type)` names the counterpart on the other platform.
- **Read permission.** HealthKit never reveals it: every read status on iOS is `'unknown'`, permanently. Use
  `permissionRequestStatus` to ask only once, and treat an empty read as "no data or no access" — see
  [iOS read permission](https://dev-eyoungmin.github.io/healthspec/guides/errors.html#two-cases-that-are-not-errors).
- **Units.** Always canonical (`kilograms`, `meters`, `percent` 0–100). Convert with `units` from `@healthspec/schema`.
- **Series.** Health Connect heart rate, cadence, power, speed and skin temperature records are flattened: one
  record per sample, id `<recordId>#<index>`.
- **Sleep.** HealthKit stage samples are grouped into sessions; the session id is the first sample's UUID.
- **Aggregates are de-duplicated across apps** where the platform aggregates: HealthKit statistics for quantity
  types, Health Connect aggregate metrics for steps, distance, energy, floors, wheelchair pushes, exercise and
  sleep duration, hydration, heart rate, resting heart rate, weight, height, blood pressure, elevation, speed,
  power, cadence and seven nutrients. Other types — and every query that excludes manual entries on Health
  Connect — are reduced from records and **not** de-duplicated. `count` and `duration` are always reduced from
  records.
- **Zones.** HealthKit aggregates in the device zone only; another `zone` rejects with `NOT_SUPPORTED`.
- **Background.**
  - *iOS:* with `background: true`, subscriptions register background delivery (`backgroundFrequency`:
    `immediate`, `hourly`, `daily` or `weekly`) and observers are re-created at launch; changes observed while the
    app was not running reach the first `subscribe` handler. HealthKit is told a delivery is handled only after
    every handler's promise settles (at most 25 seconds), so it does not suspend the app mid-sync. Unsubscribing
    keeps background delivery on — `store.backgroundDeliveryTypes()`, `store.disableBackgroundDelivery(types)` and
    `store.disableAllBackgroundDelivery()` manage it.
  - *Android:* Health Connect has no push. `subscribe` polls while the app runs. For background reads, grant
    `background` and call `store.sync(type, cursor)` from periodic work such as `expo-background-task`.

## Sources, permissions and several statistics at once

```ts
// Everything but your own writes, or only them ('self' is your bundle id / package name).
await store.read('steps', { start, end, sources: { excludeApps: ['self'] } });

// Would requestPermissions show a prompt? Never prompts itself.
if ((await store.permissionRequestStatus({ read: ['steps'] })) === 'should_request') showExplainer();

// Average, minimum and maximum over the same buckets in one call.
const days = await store.aggregateMany('heart_rate', { start, end, bucket: 'day', fns: ['avg', 'min', 'max'] });
days[0].values.max;
```

## Platform-specific extras

`AppleHealthProvider` also offers `listMedications()` (iOS 26) and `readEcgVoltages(id)`.

For a HealthKit quantity or category type the specification does not model yet, `store.readRaw({ identifier,
start, end, unit? })` (after `store.requestRawPermissions([identifier])`) returns the platform's own values and
units — outside every guarantee of the spec. Health Connect needs no escape hatch: all its records are modelled,
so `readRaw` rejects with `NOT_SUPPORTED` there.

## Size and module formats

`import { HealthStore } from '@healthspec/expo'` adds about 196 kB (minified) to an app: the specification's
type, mapping and validation tables, which Metro cannot tree-shake. A CI check keeps that from creeping up. The
raw JSON Schemas are not part of it — tooling imports them from `@healthspec/schema/bundle`.

The package ships ES modules for Metro (`react-native` / `module`) and CommonJS for Jest and Node (`main`), so
`jest-expo` needs no `transformIgnorePatterns` entry.

## Status

Pre-release. The Android module compiles in a real Expo app and its serialization is unit-tested against the
spec; the iOS module is type-checked against the iOS 15 and iOS 26 SDKs and its HealthKit tables are checked
against the HealthKit runtime. Behaviour on devices is still being verified — see
[NATIVE-VERIFICATION.md](https://dev-eyoungmin.github.io/healthspec/verification.html).

Guides: [incremental sync](https://dev-eyoungmin.github.io/healthspec/guides/incremental-sync.html) ·
[testing without a device](https://dev-eyoungmin.github.io/healthspec/guides/testing.html) · [errors](https://dev-eyoungmin.github.io/healthspec/guides/errors.html).

Migrating from another library: [react-native-healthkit](https://dev-eyoungmin.github.io/healthspec/migration/from-react-native-healthkit.html) ·
[react-native-health-connect](https://dev-eyoungmin.github.io/healthspec/migration/from-react-native-health-connect.html) ·
[react-native-health](https://dev-eyoungmin.github.io/healthspec/migration/from-react-native-health.html).

MIT licensed.
