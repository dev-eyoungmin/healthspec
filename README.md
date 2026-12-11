<div align="center">

# HealthSpec

**One typed API for Apple HealthKit and Android Health Connect in Expo**

[![npm](https://img.shields.io/npm/v/@healthspec/expo?label=%40healthspec%2Fexpo&color=17634f)](https://www.npmjs.com/package/@healthspec/expo)
[![npm downloads](https://img.shields.io/npm/dm/@healthspec/expo?color=17634f)](https://www.npmjs.com/package/@healthspec/expo)
[![CI](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml/badge.svg)](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml)
[![license](https://img.shields.io/npm/l/@healthspec/expo?color=17634f)](LICENSE)

[Documentation](https://dev-eyoungmin.github.io/healthspec/) · [Install](#install) · [Quick start](#quick-start) · [Type reference](https://dev-eyoungmin.github.io/healthspec/types/) · [vs. other libraries](docs/guides/comparison.md) · [Agent skill](docs/guides/ai-agents.md) · [Example app](example)

[English](README.md) · [한국어](README.ko.md)

</div>

> **Preview.** The npm packages are at 0.4.0; nothing is on Maven, CocoaPods or pub.dev yet. The Expo module has
> passed the conformance suite on an iPhone and on the Android 15 emulator (0.2.0); 0.3.0 and 0.4.0 additions are tested in
> CI but not yet on devices, and Android 13 and below and a phone with other apps' data are still open — see [NATIVE-VERIFICATION.md](docs/NATIVE-VERIFICATION.md).

## Verification status

What has been checked on real devices, and what has not — details in
[NATIVE-VERIFICATION.md](docs/NATIVE-VERIFICATION.md).

| | iOS (HealthKit) | Android (Health Connect) |
|---|---|---|
| Compiles in an Expo app (CI, every change) | ✅ | ✅ |
| Conformance suite over fakes of the native module (CI) | ✅ | ✅ |
| Conformance suite on a device, read-only and with writes | ✅ 7 types · iPhone 12 Pro, iOS 27 | ✅ 7 types · Android 15 emulator |
| Permission dialog on a device | ✅ | ✅ Android 15 · ⏳ Android 13 and below |
| Real data matches the schemas | ✅ steps, distance, energy | ⏳ needs a phone with data |
| Background delivery, ECG, clinical records, medications | ⏳ | ⏳ (Personal Health Record, exercise routes) |

## Features

- Read and aggregate health data through the same API on iOS and Android.
- Sync changed records with [incremental cursors](docs/guides/incremental-sync.md).
- Generate native permission configuration from the types declared in the Expo config plugin.
- Test screens and permission failures with [MockProvider](docs/guides/testing.md).

## Install

```sh
npx expo install @healthspec/expo
```

Or with your package manager: `npm install`, `pnpm add`, `yarn add` or `bun add @healthspec/expo`.
`npx expo install` is preferred — it uses your project's package manager and checks the version against your SDK.

That is the only package an app needs; it brings `@healthspec/core` and `@healthspec/schema` with it. Requires
Expo SDK 54+ (New Architecture), iOS 15.1+ and Android 8.0 (API 26)+. Real health data needs a
[development build](https://docs.expo.dev/develop/development-builds/introduction/); Expo Go runs on mock data.

1. Add the config plugin to `app.json` with the types you use (below).
2. `npx expo prebuild`, then `npx expo run:ios` or `npx expo run:android`.
3. `npx @healthspec/cli doctor` (or `pnpm dlx`, `yarn dlx`, `bunx`) to check the native configuration.

The [installation guide](docs/guides/installation.md) covers each step, which package to install when, and
Android devices without Health Connect.

## Quick start

Or run the [example app](example) from this repository. Use Expo Go for mock data or a development build for native health data.

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();          // Apple Health · Health Connect · Mock in Expo Go and tests

await store.requestSupportedPermissions({ read: ['steps', 'heart_rate', 'sleep_session'], write: ['weight'] });

const now = new Date();
const end = now;
const start = new Date(end.getTime() - 7 * 86_400_000);

const daily = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
const [latest] = await store.read('heart_rate', { start, end, order: 'desc', limit: 1 });
await store.write([{ type: 'weight', start: now, end: now, value: { kilograms: 72.4 } }]);
```

Declare the types in `app.json` and the config plugin derives every native permission, entitlement and usage
string from the specification:

```json
["@healthspec/expo", { "read": ["steps", "heart_rate", "sleep_session"], "write": ["weight"], "background": true }]
```

After `npx expo prebuild`, `npx @healthspec/cli doctor` checks the native projects for what App Review and Play Console
would reject.

## Overview

HealthSpec describes Apple HealthKit and Android Health Connect in one place: 184 health types, the identifier
and unit each platform uses for every one of them, and the behaviour a client must implement — permissions,
availability, incremental sync, aggregation and de-duplication.

The specification is the product. [`spec/schema`](spec/schema) is the single source of truth; types,
validators, mapping tables and the native packages are generated from it. Any library can implement the
specification and prove it with the conformance suite.

Type semantics follow [IEEE 1752 / Open mHealth](https://www.openmhealth.org/) where those standards define a
concept.

## Packages

| Package | Language | Contents |
|---|---|---|
| [`spec`](spec) | — | [`SPEC.md`](spec/SPEC.md) and 184 JSON Schemas |
| [`@healthspec/schema`](packages/schema) | TypeScript | types, validators, platform tables |
| [`@healthspec/core`](packages/core) | TypeScript | `Provider` contract, `HealthStore`, `MockProvider` |
| [`@healthspec/conformance`](packages/conformance) | TypeScript | conformance suite |
| [`@healthspec/cli`](packages/cli) | TypeScript | `healthspec doctor` · `healthspec mapping` |
| [`HealthSpec`](packages/apple) | Swift | HealthKit mapping — SPM and CocoaPods |
| [`dev.healthspec:healthspec`](packages/google) | Kotlin | Health Connect mapping, serialization, aggregation |
| [`healthspec`](packages/dart) | Dart | type system and mapping |

The platform packages carry no framework dependency, so a plain Swift, Kotlin or Flutter project can use the
specification directly.

## Libraries

| Framework | Platforms | Package | Status |
|---|---|---|---|
| [Expo · React Native](libraries/expo-health) (bare React Native too, [with Expo modules](docs/guides/installation.md#bare-react-native)) | iOS, Android | [`@healthspec/expo`](https://www.npmjs.com/package/@healthspec/expo) | preview (0.4.x) |
| Flutter | iOS, Android | — | planned |
| Kotlin Multiplatform | iOS, Android | — | planned |
| .NET MAUI | iOS, Android | — | planned |

## Health types

184 types — **38** on both platforms, **130** Apple only, **16** Android only.
See the generated [mapping table](docs/mapping/README.md).

Differences are declared rather than discovered:

```ts
store.support('hrv_sdnn').read;            // false on Android
store.support('hrv_sdnn').counterparts;    // [{ type: 'hrv_rmssd', interchangeable: false, reason: … }]
store.support('cervical_mucus').missingFields;  // ['sensation'] on iOS
```

`interchangeable: false` means the two measure different things and must never be converted into each other.

## Conformance

```ts
import { runConformanceSuite } from '@healthspec/conformance';

const report = await runConformanceSuite(myProvider);
report.conformant;   // every scenario cites the SPEC clause it enforces
```

The Expo providers pass the suite in CI over fakes of their native modules, and the example app runs it on a
device.

## Documentation

| | |
|---|---|
| [Documentation site](https://dev-eyoungmin.github.io/healthspec/) | all of the below, browsable, with a page per health type |
| [Specification](spec/SPEC.md) | normative behaviour |
| [Platform mapping](docs/mapping/README.md) | generated, per type and per field |
| [Verification](docs/VERIFICATION.md) | what is established, and at which level of evidence |
| [Native verification](docs/NATIVE-VERIFICATION.md) | what still needs a device |
| [Parity](docs/PARITY.md) | comparison with existing libraries |
| Guides | [installation](docs/guides/installation.md) · [incremental sync](docs/guides/incremental-sync.md) · [testing without a device](docs/guides/testing.md) · [errors](docs/guides/errors.md) |
| Migration | from [react-native-healthkit](docs/migration/from-react-native-healthkit.md) · [react-native-health-connect](docs/migration/from-react-native-health-connect.md) · [react-native-health](docs/migration/from-react-native-health.md) |

## Develop

```sh
pnpm install
pnpm codegen        # spec → generated code and docs
pnpm verify         # codegen freshness + build + typecheck + tests + the Swift runtime check
```

Native builds (Android SDK, Xcode) are covered in [CONTRIBUTING.md](CONTRIBUTING.md#native-code).

Adding a health type is one JSON file under `spec/schema/types/` plus `pnpm codegen`. See
[CONTRIBUTING.md](CONTRIBUTING.md).

## Acknowledgements

No third-party runtime dependencies. Three MIT-licensed libraries served as verification oracles and prior
art during development — see [NOTICE.md](NOTICE.md) for what each contributed.

## License

MIT
