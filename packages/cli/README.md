# @healthspec/cli

[![npm](https://img.shields.io/npm/v/@healthspec/cli?color=17634f)](https://www.npmjs.com/package/@healthspec/cli) [![CI](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml/badge.svg)](https://github.com/dev-eyoungmin/healthspec/actions/workflows/ci.yml) [![license](https://img.shields.io/npm/l/@healthspec/cli?color=17634f)](https://github.com/dev-eyoungmin/healthspec/blob/main/LICENSE)

Run it without installing:

```sh
npx @healthspec/cli doctor          # pnpm dlx · yarn dlx · bunx work the same way
```

or add it as a dev dependency (`npm install -D @healthspec/cli`) and call `healthspec` from a script.

[Documentation](https://dev-eyoungmin.github.io/healthspec/) · [Installation guide](https://dev-eyoungmin.github.io/healthspec/guides/installation.html) · [GitHub](https://github.com/dev-eyoungmin/healthspec)

## Usage

```sh
npx @healthspec/cli doctor [project] [--json]
npx @healthspec/cli mapping <type>
```

## doctor

Finds HealthKit and Health Connect configuration mistakes in an Expo project before App Review or Play Console
does. It reads the `@healthspec/expo` plugin options (from `app.json`, or `expo config` for a dynamic config) and
the prebuilt `ios/` and `android/` projects:

| Checked | Why it matters |
|---|---|
| HealthKit entitlement, background-delivery and health-records entitlements | missing entitlements fail silently or at review |
| `NSHealthShareUsageDescription`, `NSHealthUpdateUsageDescription`, clinical records description | HealthKit terminates the app without them; placeholder text fails App Review 5.1.3 |
| every Health Connect permission the declared types need, and none they do not | Health Connect never grants an undeclared permission; Play Console asks you to justify each one |
| the permissions-rationale intent filter and the Android 14 permission-usage activity alias | without them the permission dialog does not appear |
| `privacyPolicyUrl` set, and an https URL | otherwise the permission screen's "privacy policy" link opens your main activity, which has to show the policy itself; Android 16 revokes health permissions from apps that cannot |
| `<queries>` visibility of `com.google.android.apps.healthdata` | without it `availability()` cannot see Health Connect |
| `android.minSdkVersion` ≥ 26 | Health Connect's client library requires it |
| types listed under `write` that a platform does not let apps write | e.g. HealthKit reserves stand hours for Apple |

Without `ios/` and `android/`, as with EAS Build and Continuous Native Generation, it checks what the plugin will
generate from its options instead: usage descriptions that are missing, empty or the plugin's placeholder text
(including ones set through `ios.infoPlist`), and `privacyPolicyUrl`. Entitlements and the manifest itself need a
prebuild: run `npx expo prebuild` locally, without committing it, for the full check.

It exits with 1 when it finds an error, so it can gate CI after `expo prebuild`, and ends with the checklist of what
only the store consoles can verify (the Play Console health apps declaration, the HealthKit capability on the App
ID, the privacy policy).

## mapping

Prints one type's mapping on both platforms: identifiers or record class, units, permissions, required metadata,
device features, fields a platform never populates, notes and counterparts.

```
$ npx @healthspec/cli mapping hrv_sdnn
hrv_sdnn  (vitals · sample · since 1.0)
  value fields: milliseconds [ms]
…
Counterparts
  hrv_rmssd — NOT interchangeable: …
```

`doctor` and `mapping` are also importable: `import { diagnose, describeMapping } from '@healthspec/cli'`.

MIT licensed.
