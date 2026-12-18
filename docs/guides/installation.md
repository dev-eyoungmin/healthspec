# Installation

An Expo or React Native app installs one package, `@healthspec/expo`. It brings `@healthspec/core` and
`@healthspec/schema` with it; the other packages are for tooling and for people writing a provider.

| Package | Install it when |
|---|---|
| [`@healthspec/expo`](https://www.npmjs.com/package/@healthspec/expo) | you are building an app — this is the one |
| [`@healthspec/cli`](https://www.npmjs.com/package/@healthspec/cli) | not needed: run it with `npx @healthspec/cli doctor`, or add it as a dev dependency for CI |
| [`@healthspec/core`](https://www.npmjs.com/package/@healthspec/core) | you test health logic in plain Node or Jest, or write code that takes a `HealthStore` without React Native |
| [`@healthspec/schema`](https://www.npmjs.com/package/@healthspec/schema) | you need the types, mapping tables or unit helpers outside an app |
| [`@healthspec/conformance`](https://www.npmjs.com/package/@healthspec/conformance) | you implement a provider and want to prove it conforms |

## Requirements

| | Minimum |
|---|---|
| Expo | SDK 54 or newer, New Architecture |
| React Native | 0.81 or newer |
| iOS | 15.1 or newer; a device for real data (the simulator has the Health app but no sensors) |
| Android | 8.0 (API 26) or newer. Android 14+ has Health Connect built in; on 13 and below the Health Connect app has to be installed |

Health data needs native code, so a real device needs a [development build](https://docs.expo.dev/develop/development-builds/introduction/).
Expo Go works too, but only with mock data: see [step 5](#5-expo-go-and-tests).

## 1. Add the package

```sh [npx expo]
npx expo install @healthspec/expo
```

```sh [npm]
npm install @healthspec/expo
```

```sh [pnpm]
pnpm add @healthspec/expo
```

```sh [yarn]
yarn add @healthspec/expo
```

```sh [bun]
bun add @healthspec/expo
```

`npx expo install` is the one to prefer: it uses the package manager your project already uses (it reads the
lockfile) and checks the install against your Expo SDK. The others work too, as long as the project meets the
[requirements](#requirements).

## 2. Declare the types your app uses

Add the config plugin to `app.json` (or `app.config.js`) with every type the app reads or writes:

```json
{
  "expo": {
    "plugins": [
      ["@healthspec/expo", {
        "read": ["steps", "heart_rate", "sleep_session"],
        "write": ["weight"],
        "healthShareUsageDescription": "Reads your activity to show daily progress.",
        "healthUpdateUsageDescription": "Saves the weight you enter."
      }]
    ]
  }
}
```

The plugin generates everything native from that list: the HealthKit entitlement and usage strings on iOS, the
Health Connect permissions, intent filter and activity alias on Android, and `minSdkVersion` 26. Write the usage
descriptions yourself — App Review rejects generic ones. On Android, also set `privacyPolicyUrl` to your
privacy policy (`https://…`): Health Connect links to it from the permission screen, and Android 16 revokes health
permissions from apps that have nothing to show there. The other options (`background`, `history`,
`clinicalRecords`) are listed in the [`@healthspec/expo` README](https://github.com/dev-eyoungmin/healthspec/tree/main/libraries/expo-health#install).

Type ids are the ones in the [type reference](../mapping/README.md).

## 3. Build the app

```sh [npm]
npx expo prebuild
npx expo run:ios        # or: npx expo run:android
```

```sh [pnpm]
pnpm expo prebuild
pnpm expo run:ios       # or: pnpm expo run:android
```

```sh [yarn]
yarn expo prebuild
yarn expo run:ios       # or: yarn expo run:android
```

```sh [bun]
bun expo prebuild
bun expo run:ios        # or: bun expo run:android
```

With EAS, `eas build --profile development` does the same in the cloud. Run prebuild again whenever the plugin
options change.

## 4. Check the native configuration

Run the CLI without installing it:

```sh [npm]
npx @healthspec/cli doctor
```

```sh [pnpm]
pnpm dlx @healthspec/cli doctor
```

```sh [yarn]
yarn dlx @healthspec/cli doctor   # Yarn 2+; on Yarn 1 use npx
```

```sh [bun]
bunx @healthspec/cli doctor
```

To run it in CI, add it as a dev dependency instead (`npm install -D @healthspec/cli`, `pnpm add -D
@healthspec/cli`, …) and call `healthspec doctor` from a script.

`doctor` reads the generated `ios/` and `android/` projects and reports what App Review or Play Console would
reject, then lists what only the store consoles can check.

If you build with EAS and do not commit `ios/` and `android/`, `doctor` checks the plugin options instead:
missing or placeholder usage descriptions and a missing `privacyPolicyUrl`. For the entitlements and the manifest,
run `npx expo prebuild` locally first; there is no need to commit the result.

`doctor` can tell whether a usage description is missing or still the placeholder, not whether yours is specific
enough. App Review expects it to name the data the app reads or writes and what the app does with it.

## 5. Expo Go and tests

In Expo Go the native module is absent, and `HealthStore.default()` returns a `MockProvider` with seed data
shaped like the platform it runs on. Unit tests get the same provider from `@healthspec/core` — see
[Testing without a device](testing.md).

## 6. First read

```ts
import { HealthStore } from '@healthspec/expo';

const store = HealthStore.default();

const availability = await store.availability();
if (availability === 'not_installed' || availability === 'update_required') {
  await store.openInstaller(); // Android: Health Connect is missing or too old
} else if (availability === 'available') {
  await store.requestSupportedPermissions({ read: ['steps'] });

  const end = new Date();
  const start = new Date(end.getTime() - 7 * 86_400_000);
  const daily = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
}
```

`availability()` never prompts. It is `'not_installed'` or `'update_required'` only on Android, where
`openInstaller()` sends the user to the Play Store; on an iPad without Health it is `'not_supported'`.

Steps and other data the phone records itself come from a source too. On Health Connect that source used to be
the package `android`; since mid-2026 it is a per-device name such as `com.android.healthconnect.phone.<hash>`.
Do not hard-code either in `sources.apps` — read the source from a record, or filter by `excludeApps` instead.

Writing the app with Claude Code or another coding agent? Copy the [agent skill](ai-agents.md) into the project
first — `cp -R node_modules/@healthspec/expo/skills/healthspec .claude/skills/`.

Next: [keeping a copy in sync](incremental-sync.md), or the [errors](errors.md) each call can reject with.

## Bare React Native

`@healthspec/expo` is an Expo module, and an app that does not use Expo can still use it. Add Expo modules once:

```sh
npx install-expo-modules@latest
npm install @healthspec/expo
cd ios && pod install
```

Without `expo prebuild`, the config plugin from [step 2](#2-declare-the-types-your-app-uses) does not run, so
the native project has to carry what it would have written:

**iOS**

- the HealthKit capability (in Xcode, under Signing & Capabilities), which adds the
  `com.apple.developer.healthkit` entitlement;
- `NSHealthShareUsageDescription` and, if the app writes, `NSHealthUpdateUsageDescription` in `Info.plist`.

**Android**, in `AndroidManifest.xml`:

- a `<uses-permission>` for each type the app reads or writes. `npx @healthspec/cli mapping <type>` prints the
  permission names, for example `android.permission.health.READ_STEPS`;
- `<queries><package android:name="com.google.android.apps.healthdata" /></queries>`;
- on the main activity, an intent filter for `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`;
- an `activity-alias` named `ViewPermissionUsageActivity` that targets the main activity, with
  `android:permission="android.permission.START_VIEW_PERMISSION_USAGE"` and an intent filter for
  `android.intent.action.VIEW_PERMISSION_USAGE` in the category `android.intent.category.HEALTH_PERMISSIONS`.

Then [check it with `doctor`](#4-check-the-native-configuration): it reads `ios/` and `android/` the same way for
either kind of project.
