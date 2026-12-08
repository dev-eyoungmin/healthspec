/**
 * Runs the self-test (src/selftest.ts) against real Health Connect on a connected Android device or emulator.
 *
 *   pnpm device:android                 build (release), install, grant, run, report
 *   pnpm device:android --no-build      reuse the last build
 *   DEVICE=<serial>                     when more than one device is attached (see `adb devices`)
 *
 * Health Connect permissions are runtime permissions on Android 14+, so the script grants them with `pm grant`
 * and no one has to tap. On Android 13 and below (the Health Connect app) the first run shows its dialog.
 * A release build cannot hand files to adb, so the app also prints the report to logcat, which the script reads.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HEALTH_CONNECT_PERMISSIONS } from '@healthspec/schema';
import { formatReport, LOG_TAG, selfTestPassed, type SelfTestResult } from '../src/selftest-result.ts';

const EXAMPLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACKAGE = 'dev.healthspec.example';
const SCHEME = 'healthspec-example';
const TIMEOUT_MS = 5 * 60_000;

const env = { ...process.env };
env.ANDROID_HOME ??= env.ANDROID_SDK_ROOT ?? path.join(homedir(), 'Library', 'Android', 'sdk');
const adbPath = path.join(env.ANDROID_HOME, 'platform-tools', 'adb');
const ADB = existsSync(adbPath) ? adbPath : 'adb';
const args = new Set(process.argv.slice(2));

function run(cmd: string, argv: string[], cwd = EXAMPLE): string {
  return execFileSync(cmd, argv, { cwd, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * 1024 * 1024 });
}

function pickDevice(): string {
  const lines = run(ADB, ['devices']).split('\n').slice(1).map((l) => l.trim().split(/\s+/)).filter((p) => p[1] === 'device');
  const serials = lines.map((p) => p[0]!);
  const wanted = process.env.DEVICE;
  const serial = wanted ? serials.find((s) => s === wanted) : serials[0];
  if (!serial) throw new Error(wanted ? `no device ${wanted} in adb devices` : 'no Android device or emulator attached (adb devices is empty)');
  if (!wanted && serials.length > 1) console.log(`· ${serials.length} devices attached; using ${serial} (set DEVICE= to choose)`);
  return serial;
}

const adb = (serial: string, argv: string[]) => run(ADB, ['-s', serial, ...argv]);

function build(): string {
  console.log('· prebuild');
  run('npx', ['expo', 'prebuild', '-p', 'android', '--no-install']);
  console.log('· gradle assembleRelease');
  const android = path.join(EXAMPLE, 'android');
  try {
    run(path.join(android, 'gradlew'), [':app:assembleRelease', '--console=plain', '-q'], android);
  } catch (e) {
    const out = `${(e as { stdout?: string }).stdout ?? ''}\n${(e as { stderr?: string }).stderr ?? ''}`;
    console.error(out.split('\n').filter((l) => /error|FAILURE|What went wrong|e: /i.test(l)).slice(-25).join('\n'));
    throw new Error('gradle failed');
  }
  return apkPath();
}

function apkPath(): string {
  const apk = path.join(EXAMPLE, 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
  if (!existsSync(apk)) throw new Error(`no build at ${apk}: run without --no-build`);
  return apk;
}

/** Every Health Connect permission app.json declares, granted up front (Android 14+). */
function grant(serial: string): void {
  const app = JSON.parse(readFileSync(path.join(EXAMPLE, 'app.json'), 'utf8'));
  const plugin = app.expo.plugins.find((p: unknown) => Array.isArray(p) && p[0] === '@healthspec/expo')[1];
  const perms = new Set<string>();
  const table = HEALTH_CONNECT_PERMISSIONS as Record<string, { read?: string; write?: string } | undefined>;
  for (const t of plugin.read ?? []) if (table[t]?.read) perms.add(table[t].read);
  for (const t of plugin.write ?? []) if (table[t]?.write) perms.add(table[t].write);
  if (plugin.background) perms.add('android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND');
  if (plugin.history) perms.add('android.permission.health.READ_HEALTH_DATA_HISTORY');
  let granted = 0;
  for (const p of perms) {
    try {
      adb(serial, ['shell', 'pm', 'grant', PACKAGE, p]);
      granted++;
    } catch {
      // Not grantable here (Android 13 and below, or not declared): the dialog asks instead.
    }
  }
  console.log(`· granted ${granted}/${perms.size} Health Connect permissions`);
}

/** The report the app printed to logcat in numbered chunks (see LOG_TAG in src/selftest-result.ts). */
function readReport(serial: string, runId: string): SelfTestResult | null {
  const log = adb(serial, ['logcat', '-d', '-v', 'raw', '-s', 'ReactNativeJS:I']);
  const chunks = new Map<number, string>();
  let total = 0;
  for (const line of log.split('\n')) {
    const m = new RegExp(`${LOG_TAG} ${runId} (\\d+)/(\\d+) (.*)$`).exec(line);
    if (!m) continue;
    chunks.set(Number(m[1]), m[3]!);
    total = Number(m[2]);
  }
  if (total === 0 || chunks.size < total) return null;
  return JSON.parse(Array.from({ length: total }, (_, i) => chunks.get(i + 1)).join(''));
}

async function main(): Promise<void> {
  const serial = pickDevice();
  const model = adb(serial, ['shell', 'getprop', 'ro.product.model']).trim();
  const release = adb(serial, ['shell', 'getprop', 'ro.build.version.release']).trim();
  console.log(`· device: ${model} (Android ${release})`);

  const apk = args.has('--no-build') ? apkPath() : build();
  console.log('· install');
  adb(serial, ['install', '-r', apk]);
  grant(serial);

  const runId = `${Date.now()}`;
  adb(serial, ['logcat', '-c']);
  console.log('· launch self-test');
  adb(serial, ['shell', 'am', 'force-stop', PACKAGE]);
  adb(serial, ['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `${SCHEME}://selftest?run=${runId}`, PACKAGE]);

  const deadline = Date.now() + TIMEOUT_MS;
  let hinted = false;
  for (;;) {
    const result = readReport(serial, runId);
    if (result) {
      console.log(`\n${formatReport(result).join('\n')}`);
      process.exitCode = selfTestPassed(result) ? 0 : 1;
      return;
    }
    if (Date.now() > deadline) throw new Error('no report within 5 minutes: is the screen unlocked, and was the Health Connect dialog approved?');
    if (!hinted && Date.now() > deadline - TIMEOUT_MS + 20_000) {
      console.log('· waiting — if a Health Connect dialog is showing, approve it (Android 13 and below, first run only)');
      hinted = true;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

main().catch((e: unknown) => {
  console.error(`✖ ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
