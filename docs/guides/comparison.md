# Compared with other libraries

Some React Native health libraries wrap one platform; others, like HealthSpec, cover both. HealthSpec's approach is
platform-neutral types with a specification that says what each call does where the platforms disagree.

| | HealthSpec | `@kingstinct/react-native-healthkit` | `react-native-health` | `@appeeky/expo-healthkit` | `react-native-health-connect` |
|---|---|---|---|---|---|
| iOS (HealthKit) | ✔ | ✔ | ✔ | ✔ | — |
| Android (Health Connect) | ✔ | — | — | ✔ | ✔ |
| One API for both | ✔ | — | — | ✔ | — |
| How types are named | neutral ids (`steps`) | HealthKit identifiers | a method per type | HealthKit identifiers, on Android too | Health Connect records |
| Built-in mock for Expo Go and tests | ✔ | — | — | — | — |
| Specification and conformance suite | ✔ | — | — | — | — |

Checked against each project's public documentation in December 2026; they change, so check again before you choose.
SDKs that belong to a health-data service are not compared here, though some of them cover both platforms too.

## What HealthSpec gives you

- **Neither platform is the model.** `store.read('heart_rate', …)` returns the same record shape and units from HealthKit
  and Health Connect. Where they disagree — a type one platform lacks, read permission HealthKit never reveals,
  aggregates HealthKit computes only in the device's zone — the difference is declared
  (`store.support(type)`, `capabilities()`), not discovered in production. Measurements that only look alike stay
  apart: heart rate variability is `hrv_sdnn` on iOS and `hrv_rmssd` on Android, never one type.
- **184 health types** with their mappings in JSON Schema: every Health Connect record, 168 HealthKit types,
  clinical records on both platforms. Browse them in the [type reference](../mapping/README.md).
- **Writes are validated** against the schema before they reach the platform, and every failure is one of a
  few [error codes](errors.md).
- **Incremental sync with one cursor format** on both platforms, including what to do when a cursor expires,
  a work budget per call (`limit`, `hasMore`) for short background windows, and specified rules for series
  samples and sleep stages in change feeds — see [keeping a copy in sync](incremental-sync.md).
- **Mock data in Expo Go and CI.** `HealthStore.default()` falls back to a mock that mirrors the platform it
  runs on, so screens and tests work without a device ([testing](testing.md)).
- **A conformance suite** that runs the same checks against every provider, on devices and in CI.
- **The config plugin is generated from the spec**: list type ids and the HealthKit entitlement, usage
  strings, Health Connect permissions, Android 14 activity alias and Android 16 privacy-policy screen follow.

## Platform features you still get

Wrapping both platforms does not mean the lowest common denominator. On iOS: workouts with routes, ECG voltages,
heartbeat series, State of Mind, medications (iOS 26), audiograms, characteristics (`getProfile()`), the user's
preferred units, background delivery with HealthKit's completion handler held until your handlers finish, and
`readRaw` for identifiers the spec does not model yet. On Android: exercise routes with Health Connect's
per-session consent, planned exercise, Personal Health Records, history and background read permissions.

## Choosing

- **iOS only, with HealthKit's own identifiers and units throughout:** a HealthKit wrapper fits.
- **Both platforms, in HealthKit's vocabulary:** `@appeeky/expo-healthkit` takes Apple's identifiers on Android too,
  which suits an app already written around them.
- **Both platforms, with neutral types, Android's own records included, and a mock for Expo Go and tests:** HealthSpec.

The [migration guides](index.html#migration) list the counterpart of each call for three of these libraries.
