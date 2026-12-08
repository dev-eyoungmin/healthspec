# HealthSpec example

A seven-day summary — steps, distance, active energy, heart rate, sleep stages and workouts — built once and
running on both platforms.

```sh
pnpm install
pnpm --filter healthspec-example test    # the data layer, against MockProvider
npx expo start                           # Expo Go: MockProvider with seed data, no device needed
npx expo run:ios                         # a real build, reading Apple Health
npx expo run:android                     # a real build, reading Health Connect
pnpm device:ios                          # the self-test on a connected iPhone, unattended
pnpm device:android                      # the same on an Android device or emulator
```

## On a device, unattended

```sh
pnpm device:ios        # a paired iPhone (Xcode)
pnpm device:android    # an attached Android device or emulator (JDK 17+, Android SDK)
```

Each builds the app in release, installs it, opens it on `healthspec-example://selftest`, and prints what
[`src/selftest.ts`](src/selftest.ts) found against the real health store:

- the conformance suite, read-only and with writes, for every type in `app.json`;
- every record of those types from the last 30 days, validated against its JSON Schema;
- that filtering by app returns the app's own record and not another's;
- that deleting another app's record rejects with `PERMISSION_DENIED`;
- that nothing the self-test wrote is left behind (it deletes any leftovers it finds).

It exits with 1 when anything fails. Test records are written and deleted again within the run.

- **iOS:** the report comes back from `Documents/selftest.json`. The first run shows the Health permission
  sheet — approve it once. `APPLE_TEAM_ID=<team id>` signs with that team (remembered in `build/` for later
  runs); `DEVICE=<udid or name>` picks among several iPhones. The phone must be unlocked.
- **Android:** the report comes back through logcat. On Android 14+ the script grants the Health Connect
  permissions with `pm grant`, so no one taps; on 13 and below approve the dialog once. `DEVICE=<serial>` picks
  among several devices.
- `--no-build` reinstalls the last build: seconds instead of minutes.

## What it demonstrates

**One call, both platforms.** `loadSummary` is the whole data layer and contains no `Platform.OS`:

```ts
const daily = await store.aggregate('steps', { start, end, fn: 'sum', bucket: 'day' });
const [latest] = await store.read('heart_rate', { start, end, order: 'desc', limit: 1 });
```

**Values arrive canonical.** Distance is metres, weight kilograms, heart rate bpm — on both platforms. The
screen formats; it never converts.

**Differences are declared, not discovered.** The screen asks `store.support(type)` and renders a "not
available here" row with the counterpart, instead of an empty card the user cannot explain.

**Permissions are declared once.** `requestSupportedPermissions` narrows the app's type list to what the
platform actually has, so the same declaration works on iOS and Android.

**No device required to build the screen.** Without a native module the store falls back to `MockProvider`
with deterministic seed data, which is also what the tests run against — `test/summary.test.ts` exercises the
whole data layer in plain Node, including a platform that is missing two of the types.
