# Compared with other libraries

Every other React Native health library wraps one platform. HealthSpec is one API over both, defined by a
specification that says what each call does where the platforms disagree.

| | HealthSpec | `@kingstinct/react-native-healthkit` | `react-native-health` | `expo-healthkit` (appeeky) | `react-native-health-connect` |
|---|---|---|---|---|---|
| iOS (HealthKit) | ✔ | ✔ | ✔ | ✔ | — |
| Android (Health Connect) | ✔ | — | — | — | ✔ |
| One API for both | ✔ | — | — | — | — |
| Built-in mock for Expo Go and tests | ✔ | — | — | — | — |
| Specification and conformance suite | ✔ | — | — | — | — |

## What only HealthSpec does

- **One call, both platforms.** `store.read('heart_rate', …)` returns the same record shape from HealthKit and
  Health Connect. Where they disagree — a type one platform lacks, read permission HealthKit never reveals,
  aggregates HealthKit computes only in the device's zone — the difference is declared
  (`store.support(type)`, `capabilities()`), not discovered in production.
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

If your app is iOS-only and wants HealthKit's own identifiers and units throughout, a HealthKit wrapper fits.
If it ships on both platforms, or may later, HealthSpec spares you writing and testing the mapping twice. The
[migration guides](index.html#migration) list each call's counterpart.
