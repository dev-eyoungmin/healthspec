/**
 * Runs the conformance suite against real HealthKit on a connected iPhone, unattended after the first run.
 *
 *   pnpm device:ios                 build (Release), install, run, report
 *   pnpm device:ios --no-build      reuse the last build
 *   APPLE_TEAM_ID=XXXXXXXXXX        the signing team, if the Xcode project does not have one yet
 *   DEVICE=<udid or name>           when more than one device is connected
 *
 * The app opens on healthspec-example://selftest?run=<id>, runs the suite read-only and with writes, and writes
 * Documents/selftest.json (src/selftest.ts); this script copies that file back and prints it. The first run on a
 * device shows the Health permission sheet, which someone has to approve once.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXAMPLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLE_ID = 'dev.healthspec.example';
const SCHEME = 'healthspec-example';
const TIMEOUT_MS = 5 * 60_000;

// xcode-select may point at the Command Line Tools, which have no devicectl.
const XCODE = '/Applications/Xcode.app/Contents/Developer';
const env = { ...process.env };
if (!env.DEVELOPER_DIR && existsSync(XCODE)) env.DEVELOPER_DIR = XCODE;

const work = mkdtempSync(path.join(tmpdir(), 'healthspec-device-'));
const args = new Set(process.argv.slice(2));

function run(cmd: string, argv: string[], options: { cwd?: string; quiet?: boolean } = {}): string {
  return execFileSync(cmd, argv, { cwd: options.cwd ?? EXAMPLE, env, encoding: 'utf8', stdio: options.quiet ? 'pipe' : ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 });
}

function devicectl(argv: string[]): unknown {
  const out = path.join(work, `devicectl-${Date.now()}.json`);
  run('xcrun', ['devicectl', ...argv, '--json-output', out, '--quiet'], { quiet: true });
  return JSON.parse(readFileSync(out, 'utf8'));
}

interface Device {
  identifier: string;
  hardwareProperties: { udid: string; marketingName?: string; platform: string; reality: string };
  deviceProperties: { name: string };
  connectionProperties: { pairingState: string };
}

function pickDevice(): Device {
  const { result } = devicectl(['list', 'devices']) as { result: { devices: Device[] } };
  const phones = result.devices.filter(
    (d) => d.hardwareProperties.platform === 'iOS' && d.hardwareProperties.reality === 'physical' && d.connectionProperties.pairingState === 'paired',
  );
  const wanted = process.env.DEVICE;
  const device = wanted
    ? phones.find((d) => [d.hardwareProperties.udid, d.identifier, d.deviceProperties.name].includes(wanted))
    : phones[0];
  if (!device) throw new Error(wanted ? `no paired iPhone matches DEVICE=${wanted}` : 'no paired iPhone found: connect one and trust this Mac');
  if (!wanted && phones.length > 1) console.log(`· ${phones.length} iPhones paired; using the first (set DEVICE= to choose)`);
  return device;
}

function build(udid: string): string {
  const ios = path.join(EXAMPLE, 'ios');
  // Not --clean: prebuild brings app.json and plugin changes into an existing ios/ too.
  console.log('· prebuild');
  run('npx', ['expo', 'prebuild', '-p', 'ios', '--no-install']);
  console.log('· pod install');
  run('pod', ['install'], { cwd: ios });
  const workspace = readdirSync(ios).find((f) => f.endsWith('.xcworkspace'))!;
  const scheme = workspace.replace(/\.xcworkspace$/, '');
  const derived = path.join(EXAMPLE, 'build', 'device');
  console.log(`· xcodebuild ${scheme} (Release) for ${udid}`);
  const team = process.env.APPLE_TEAM_ID;
  const result = spawnSync(
    'xcodebuild',
    [
      '-workspace', path.join(ios, workspace),
      '-scheme', scheme,
      '-configuration', 'Release',
      '-destination', `id=${udid}`,
      '-derivedDataPath', derived,
      '-allowProvisioningUpdates',
      ...(team ? [`DEVELOPMENT_TEAM=${team}`, 'CODE_SIGN_STYLE=Automatic'] : []),
      'build',
    ],
    { cwd: ios, env, stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 },
  );
  if (result.status !== 0) {
    const lines = `${result.stdout}\n${result.stderr}`.split('\n').filter((l) => /\berror:|^Error:|BUILD FAILED|failed with a nonzero/.test(l));
    console.error(lines.slice(-20).join('\n'));
    if (lines.some((l) => /team|signing|provisioning/i.test(l)))
      console.error('\nSigning failed: set APPLE_TEAM_ID to your team id, and sign in to Xcode with that account.');
    throw new Error('xcodebuild failed');
  }
  return appPath(derived, scheme);
}

function appPath(derived: string, scheme: string): string {
  const app = path.join(derived, 'Build', 'Products', 'Release-iphoneos', `${scheme}.app`);
  if (!existsSync(app)) throw new Error(`no build at ${app}: run without --no-build`);
  return app;
}

function readReport(udid: string): { run?: string } | null {
  const dest = path.join(work, 'selftest.json');
  try {
    devicectl([
      'device', 'copy', 'from', '--device', udid,
      '--domain-type', 'appDataContainer', '--domain-identifier', BUNDLE_ID,
      '--source', 'Documents/selftest.json', '--destination', dest,
    ]);
    return JSON.parse(readFileSync(dest, 'utf8'));
  } catch {
    return null;
  }
}

interface Report {
  conformant: boolean;
  passed: number;
  failed: number;
  skipped: number;
  results: Array<{ id: string; clause: string; status: string; detail?: string }>;
}

function print(label: string, report: Report | undefined): boolean {
  if (!report) {
    console.log(`  ${label}: not run`);
    return false;
  }
  console.log(`  ${label}: ${report.conformant ? '✔ conformant' : '✖ not conformant'} — ${report.passed} passed · ${report.failed} failed · ${report.skipped} skipped`);
  for (const r of report.results.filter((x) => x.status === 'failed')) console.log(`    ✖ ${r.id} (${r.clause})${r.detail ? `: ${r.detail}` : ''}`);
  return report.conformant;
}

async function main(): Promise<void> {
  const device = pickDevice();
  const udid = device.hardwareProperties.udid;
  console.log(`· device: ${device.deviceProperties.name} (${device.hardwareProperties.marketingName ?? 'iPhone'})`);

  const ios = path.join(EXAMPLE, 'ios');
  const app = args.has('--no-build')
    ? appPath(path.join(EXAMPLE, 'build', 'device'), readdirSync(ios).find((f) => f.endsWith('.xcworkspace'))!.replace(/\.xcworkspace$/, ''))
    : build(udid);

  console.log('· install');
  devicectl(['device', 'install', 'app', '--device', udid, app]);

  const runId = `${Date.now()}`;
  console.log('· launch self-test');
  devicectl(['device', 'process', 'launch', '--device', udid, '--terminate-existing', '--payload-url', `${SCHEME}://selftest?run=${runId}`, BUNDLE_ID]);

  const deadline = Date.now() + TIMEOUT_MS;
  let hinted = false;
  for (;;) {
    const report = readReport(udid) as (Record<string, unknown> & { run?: string }) | null;
    if (report?.run === runId) {
      console.log(`\nprovider ${report.provider} · availability ${report.availability}`);
      if (report.error) console.log(`  ✖ ${report.error}`);
      const ok = [print('read-only', report.readOnly as Report | undefined), print('with writes', report.writes as Report | undefined)].every(Boolean);
      process.exitCode = ok && !report.error ? 0 : 1;
      return;
    }
    if (Date.now() > deadline) throw new Error('no report within 5 minutes: is the phone unlocked, and was the Health sheet approved?');
    if (!hinted && Date.now() > deadline - TIMEOUT_MS + 20_000) {
      console.log('· waiting — if the Health permission sheet is showing on the phone, approve it (first run only)');
      hinted = true;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

main().catch((e: unknown) => {
  console.error(`✖ ${e instanceof Error ? e.message : String(e)}`);
  process.exitCode = 1;
});
