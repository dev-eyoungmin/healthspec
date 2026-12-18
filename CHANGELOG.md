# Changelog

Versions move independently for the specification and each platform package; see
[`healthspec-versions.json`](healthspec-versions.json).

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## Unreleased

## npm 0.4.2 — 2026-12-18

### Fixed

- `healthspec doctor` reported "no activity handles ACTION_SHOW_PERMISSIONS_RATIONALE" as an error, and exited with
  1, for a project with `privacyPolicyUrl` set — the setup the docs recommend — although the rationale activity was
  there.

### Added

- `healthspec doctor` without `ios/` and `android/` (EAS Build with Continuous Native Generation) checks the
  plugin options: usage descriptions that are missing, empty or the placeholder text, including ones set through
  `ios.infoPlist`, and `privacyPolicyUrl`. Before, it only said to prebuild.
- `healthspec doctor` reports a `privacyPolicyUrl` that is not https as an error, as prebuild rejects it.

## npm 0.4.1 — 2026-12-14

Documentation only; the code is the same as 0.4.0.

### Documentation

- New order for the READMEs: example, reasons and install first; verification and spec detail after.
- Corrected the comparison with other libraries: HealthSpec is not the only one with one API for both platforms.
- Corrected the 0.3.0 notes: source filters apply to reads and aggregates, not to `changes`.
- The first example in each README compiles as written, and a test keeps it so.

## npm 0.4.0 — 2026-12-11

Bounded sync: a `changes` call, and a `syncTypes` run, can now be held to a budget that fits a short background
window. Before, one call drained the whole Health Connect change journal. Tests now also cover sleep sessions and
series samples in change feeds (SPEC §5.3).

### Specification 0.3

Minor (§10): one result field and clarified clauses, nothing removed.

- §8.1 **paging**: `limit` is a work budget counted in native changes read, not changes returned; a provider
  stops at the first native page boundary at or after it and returns `hasMore: true`. Without `limit` a provider
  returns everything. The payload may exceed `limit` (pages and series records are never split). Snapshots may
  be paged; every page has `snapshot: true`, and changes made meanwhile arrive afterwards as deltas.
- §5.3: a change feed delivers every element of an upserted series record, unclipped and in one call.

### Added

- **`ChangeSet.hasMore`** on every provider.
- **`changes(type, { limit })` on Health Connect.** The native read stops between change pages once the budget
  is spent, instead of reading the whole journal into memory. A first snapshot with `limit` reads one native page
  per call and keeps the changes token taken before the first page.
- **iOS:** `hasMore` when a `HKAnchoredObjectQuery` page is full, and every page of a paged first import is marked
  `snapshot: true`.
- **`syncTypes({ limit, maxBatches })`** — batches of at most about `limit` changes, and a cap on batches per
  type per run; `report.incomplete` lists types cut off by the cap, which continue from their saved cursor next
  time. `SyncBatch.hasMore` is new; `resynced` is now true only on the first batch of a snapshot.
- **`store.sync(type, cursor, { limit })`.**

### Changed

- `store.changes` rejects a `limit` that is not a positive integer with `INVALID_ARGUMENT`.
- Cursors may carry snapshot-resume state; cursors stored by 0.3.x still resume.

## npm 0.3.0 — 2026-12-10

Parity with other Expo HealthKit modules, and the Health Connect changes of 2025–2026. 184 types. The new
native code (audiograms, planned exercise, held background deliveries) is built and tested in CI but has not yet
run on a device.

### Specification 0.2

The specification moves from 0.1 to 0.2 (minor: new types and clauses, nothing removed or changed
incompatibly — §10).

- New types `audiogram` and `planned_exercise_session`; new optional field `exercise_session.plannedSessionId`.
- New clauses: source exclusion and `'self'` (§5.1), request status (§3.4), raw access outside the spec (§9.1).
- `x-healthspec.since` now names real spec versions: `0.1` for the original 182 types (they said `1.0`, a version
  that does not exist yet) and `0.2` for the new ones. Codegen rejects a `since` later than the spec version in
  `healthspec-versions.json`.

### Added

- **`sources.excludeApps`** and the app id **`'self'`** on reads and aggregates, on both platforms: drop
  your own writes, or read only them (SPEC §5.1).
- **`permissionRequestStatus(request)`** — `'should_request'`, `'unnecessary'` or `'unknown'`, without prompting
  (SPEC §3.4).
- **`aggregateMany(type, { fns })`** — several aggregate functions over the same buckets.
- **Background delivery management (iOS):** `backgroundDeliveryTypes()`, `disableBackgroundDelivery(types)`,
  `disableAllBackgroundDelivery()`, and the `weekly` frequency. A delivery is completed only after every
  handler's promise settles (at most 25 seconds), so HealthKit no longer suspends the app mid-sync.
- **`audiogram`** (HealthKit): per-ear hearing thresholds by frequency.
- **`planned_exercise_session`** (Health Connect, `FEATURE_PLANNED_EXERCISE`): training plans with blocks, steps,
  goals and intensity targets. `exercise_session.plannedSessionId` links a workout to its plan.
- **`readRaw` / `requestRawPermissions`** (iOS): HealthKit quantity and category identifiers the specification does
  not model, in the platform's own units. Outside the spec's guarantees (SPEC §9.1).
- Config plugin **`privacyPolicyUrl`**: Health Connect's permission-rationale screen opens your policy. Android 16
  revokes health permissions from apps without one; `healthspec doctor` warns when it is missing.

- **Agent skill** in `@healthspec/expo` (`skills/healthspec`): rules, setup and an example per operation, plus
  every type id with its fields, units and platforms, for Claude Code and other coding agents. Its examples are
  typechecked in CI; `types.md` is generated from the spec. See the [guide](docs/guides/ai-agents.md).
- `llms.txt` on the documentation site.

### Documentation

- [Errors](docs/guides/errors.md#two-cases-that-are-not-errors): why iOS read permission is always `'unknown'`,
  and the pattern for asking once and handling empty reads.

### Fixed

- Health Connect: an empty change or page token (`""`) ends paging instead of requesting the first page again.

## npm 0.2.0 — 2026-12-08

Fixes found by running the library on an iPhone and an Android emulator. Update if you call `delete({ ids })`
with ids your app may not own, or request permissions on Android 14+.

### Found on devices

`pnpm device:ios` and `pnpm device:android` run the conformance suite and extra checks on a connected iPhone or Android device (see
[`example/README.md`](example/README.md#on-a-device-unattended)). Its first runs found:

- **Deleting another app's record resolved.** HealthKit's `deleteObjects` skips objects the app did not save
  without an error, so `delete({ ids })` reported success while deleting nothing. It now rejects with
  `PERMISSION_DENIED` (SPEC §7). No data was at risk: HealthKit never deleted the other app's record.
- **The conformance suite misplaced records with nested times.** It moved a test record's `start`/`end` to the
  present but left the instants inside the value (sleep stages) at the schema example's date, so HealthKit saved
  the stages months in the past. Nested instants now move with the record. A suite run with writes on an older
  version may have left a sleep session dated 2026-08-21 behind; the self-test deletes the example app's leftovers.
- **Android 14+: the Health Connect permission request never returned.** The dialog showed and the grant was
  stored, but `requestPermissions` stayed pending, so an app awaiting it hung. On Android 14+ the Health Connect
  contract is a runtime-permission request, and Expo's activity-result registry does not receive its result. The
  module now asks through Expo's permissions service there. It also asks only for permissions not yet granted, and
  shows no dialog when all are. Found on an Android 15 emulator with `pnpm device:android`.
- The suite accepts `CURSOR_EXPIRED` after a deletion when a full resync then no longer contains the record —
  what HealthKit sleep sessions do, since a deleted stage cannot be mapped back to its derived session (§8.1).

## npm 0.1.1 — 2026-12-08

Documentation only; no code changes.

- Each package README on npm now has install commands for npm, pnpm, Yarn and Bun, badges, and links that work
  outside the repository (they pointed at relative paths, which npm cannot resolve).
- The CLI is documented as `npx @healthspec/cli doctor`. `npx healthspec doctor` only works where
  `@healthspec/cli` is already installed; elsewhere npx looks for an unscoped `healthspec` package.
- New [installation guide](docs/guides/installation.md).

## npm 0.1.0 — 2026-12-07

The first npm release: `@healthspec/expo`, `core`, `schema`, `conformance` and `cli`. Nothing is published to Maven,
CocoaPods or pub.dev yet, and behaviour on physical devices is still being verified — see
[`docs/NATIVE-VERIFICATION.md`](docs/NATIVE-VERIFICATION.md).

### The native modules build

Until now neither native module had been compiled. The Android module now builds inside a real Expo SDK 54 app and
the iOS module type-checks against the iOS 15 and iOS 26 SDKs; CI builds both example apps.

- **Packaging.** `@healthspec/expo` depended on a Gradle project autolinking never includes and on a `HealthSpec`
  pod that is not published, so no app could build it. `pnpm codegen` now copies the shared Swift and Kotlin
  sources into the Expo package, and `codegen:check` keeps the copies in sync.
- **Android** compile errors fixed: experimental APIs without opt-in, internal record interfaces, eight record
  constructors with arguments in the wrong order, `Metadata` factories, a nonexistent mindfulness constant and
  FHIR field, a missing PHR request argument. `packages/google` builds standalone and is unit-tested.
- **iOS** compile errors fixed: the ECG voltage query's callback, and iOS 26 medication APIs that did not compile
  with Xcode 16 (now behind `#if compiler(>=6.2)`).
- The config plugin raises `minSdkVersion` to 26, always sets the HealthKit update description, and sets the
  clinical records description.

### Fixed

Crashes (HealthKit raises exceptions Swift cannot catch):

- 17 types were declared writable that HealthKit reserves for Apple; requesting write access to any of them
  terminated the app. `healthspec-check` now asks the HealthKit runtime which types may be shared, parses every
  unit string and checks aggregate functions against each quantity's aggregation style.
- `medication_dose` was requested through type-wide read authorization, which HealthKit forbids.
- `insulin_delivery` and `menstruation_flow` were written without metadata HealthKit requires; the insulin reason
  was also sent as a string. Mappings can now declare enum values and required metadata.
- Metadata read back from HealthKit was written again as strings. Calls that can raise now run through an
  Objective-C exception catcher and reject instead.

Wrong data:

- Health Connect nutrient aggregates were 1000× too small (sodium 1,000,000×).
- Health Connect clinical records could not be read: the provider sent a resource type where the module expected a
  type id. Dates and names are now derived from the FHIR resource.
- Series samples outside the query range were returned; `readById` of a sample returned the first sample; writes
  returned ids a read never produced; deleting one sample deleted the whole record.
- Skin temperature samples could not be written, because Health Connect requires a series record to span time; series samples are now written with a 1 ms span.
- HealthKit reads included intervals ending exactly at `start`; `limit` was applied before the app filter; bucketed
  statistics had a trailing empty bucket; aggregates ignored the app filter.
- Deleting a HealthKit sleep session deleted one stage; a meal read back under a different id than it was written with.
- Health Connect aggregation counted data before the range start and silently returned `null` for unknown fields.
- The ECG `unrecognized` classification had the wrong raw value.
- Activity summaries were anchored to UTC midnight instead of local midnight.
- The example app labelled days with their UTC date.

Spec compliance:

- Writes are atomic on both platforms and validated before the native call (SPEC §7).
- Capabilities reflect the running device: HealthKit types newer than the OS and Health Connect features the
  device lacks are unsupported, not failures.
- A Health Connect permission request that failed to launch blocked every later one, and concurrent requests failed; requests now queue.
- API 26–27 reported Health Connect as `not_installed` instead of `not_supported`.
- HealthKit background delivery: observers are re-created at launch by an app delegate subscriber, and changes
  observed before JavaScript listens are delivered to the first subscription.
- React hooks no longer apply a stale response over a newer one.

### Fit for an app to depend on

- **Half the bundle, gone.** `@healthspec/expo` added 345 kB (minified) to an app; it now adds 183 kB, and a CI
  budget keeps it there. The generated validators were a function per constraint across 182 types — the
  constraints are data now, interpreted by 120 lines. The platform, identifier and permission tables are derived
  from the mappings instead of generated a second time, provenance metadata stays out of the runtime table, and
  the raw JSON Schemas and type examples moved behind `@healthspec/schema/bundle` and `/examples`.
- **CommonJS as well as ES modules.** Metro reads the ES build, Jest and Node read the CommonJS one, so an app
  testing with `jest-expo` no longer needs a `transformIgnorePatterns` entry. The release check installs each
  packed tarball and loads it both ways.
- **`syncTypes`** — the incremental-sync loop every mirroring app writes: cursors per type in any AsyncStorage-like
  storage, stored only after a batch is handled (at least once, never lost), a resync flag when a cursor expires,
  and types the platform lacks skipped rather than failing.
- **The hooks are tested**, rendered: a slow earlier query no longer wins, no state is set after unmount, and two
  overlapping syncs do not report the same changes twice. They no longer import React Native either, so they can
  be rendered in a plain Node test.
- **Guides** for [incremental sync](docs/guides/incremental-sync.md), [testing without a device](docs/guides/testing.md)
  and [what each error means](docs/guides/errors.md).
- Peer dependency ranges an app can check (`expo >=54`, `react >=19`, `react-native >=0.81`), and release checks
  for bundle size, module formats and version agreement across packages.
- **`readChunks`** — a wide range, a window at a time. A year of heart rate is hundreds of thousands of samples
  in one array; this yields a page per window instead, de-duplicating the records that straddle a boundary, and
  stops early on a `limit` or an abort signal.
- **A documentation site**, at [dev-eyoungmin.github.io/healthspec](https://dev-eyoungmin.github.io/healthspec/):
  the guides and the specification, and a page per health type with its fields, units, aggregation and the exact
  HealthKit identifier or Health Connect record it maps to — searchable, and generated from `spec/schema`, so it
  cannot drift from the packages. A link checker covers every internal link and anchor, and CI runs it.
- **Every package carries its licence and says where to file a bug.** npm publishes one directory, not the
  repository, so each package now packs its own `LICENSE` and declares `keywords`, `bugs` and the Node version it
  needs. The release check fails if a tarball loses any of them.

### Added

- **`@healthspec/cli`** — `healthspec doctor` checks a prebuilt Expo project for what App Review and Play Console
  reject; `healthspec mapping <type>` prints one type's platform mapping.
- **Conformance** — scenarios for atomic writes, write → read → delete round trips, change feeds, read-only types,
  unknown aggregate fields, DST buckets and HealthKit's `unknown` read status. Both Expo providers pass the suite
  in CI; the example app runs it on a device.
- **Migration guides** from `@kingstinct/react-native-healthkit`, `react-native-health-connect` and
  `react-native-health`.
- `MockProvider({ platform })` mirrors a platform's types and optional operations; Expo Go uses it.
- `TYPE_EXAMPLES`; `SCHEMA_BUNDLE` moved to `@healthspec/schema/bundle` so apps do not bundle it.
- SPEC: series ids and single-sample deletes (§5.3), derived-session deletes (§5.4), clinical record dates (§5.5),
  range-clipped buckets and zone support (§6.2), non-de-duplicated fallbacks (§6.3), atomic writes and
  platform-required fields (§7), background delivery (§8.2), device-specific capabilities (§9).
- CI: Android (unit tests and example app build), iOS (example app build with Xcode 16.4 and the latest Xcode),
  Dart, and npm tarball checks; a tag-triggered npm release workflow.

### Added

- **Specification** — 182 health types as JSON Schema with their HealthKit and Health Connect mappings, plus
  `spec/SPEC.md` for permission semantics, availability, cursors, aggregation and the provider contract.
- **Codegen** — 13 artefacts generated from the spec: TypeScript types, dependency-free validators, platform
  tables, Kotlin, Swift, Dart and the Expo plugin's permission table.
- **`@healthspec/schema`** — generated types and the platform-difference tables (cross-platform / iOS-only /
  Android-only, missing fields, counterparts with an `interchangeable` flag).
- **`@healthspec/core`** — the `Provider` contract, `HealthStore`, opaque sync cursors, zone-aware time
  buckets and `MockProvider` with deterministic seed data.
- **`@healthspec/conformance`** — scenarios that each cite the SPEC clause they enforce.
- **Platform packages** — `HealthSpec` (Swift), `dev.healthspec:healthspec` (Kotlin), `healthspec` (Dart), all
  free of any framework dependency.
- **`@healthspec/expo`** — Expo module with both providers, a config plugin that derives native permissions
  from the declared types, and React hooks.
- **Verification** — cross-check against three libraries that compile against the real SDKs, plus
  `healthspec-check`, which asks HealthKit to resolve every identifier the spec names.

### Fixed before first release

Found by the verification tooling rather than by users:

- Five quantity types were declared writable that HealthKit refuses to write.
- `environmental_audio_exposure_event` used an identifier HealthKit does not resolve. Apple renamed the Swift
  case in iOS 14 but kept the raw value `HKCategoryTypeIdentifierAudioExposureEvent`; the comparison library
  had derived its string from the case name, so only the runtime check caught it.
- The Swift, Dart and Kotlin emitters did not escape quotes in generated string literals.
- `MockProvider` disagreed with its own `capabilities()`, so an unsupported type surfaced as
  `PERMISSION_DENIED` instead of `NOT_SUPPORTED`.
- `MockProvider` reported write permission statuses for types requested only for reading.
- `HealthStore` threw synchronously on argument validation while returning a promise, so a single `.catch()`
  did not cover both failure modes.
