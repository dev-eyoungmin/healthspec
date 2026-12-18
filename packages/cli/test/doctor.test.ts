import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { describeMapping, diagnose } from '../src/api.js';
import { readPlist } from '../src/files.js';

const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'app');

/** A copy of the example app's prebuild output, edited by `mutate`. */
function project(mutate: (dir: string) => void = () => {}): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'healthspec-doctor-'));
  cpSync(FIXTURE, dir, { recursive: true });
  mutate(dir);
  return dir;
}
const edit = (file: string, from: string | RegExp, to: string) => writeFileSync(file, readFileSync(file, 'utf8').replace(from, to));
const errors = (dir: string) => diagnose(dir).findings.filter((f) => f.level === 'error').map((f) => f.message);

test('the example app, prebuilt with the config plugin, is clean', () => {
  const dir = project();
  try {
    const report = diagnose(dir);
    assert.deepEqual(report.findings.filter((f) => f.level === 'error'), []);
    assert.ok(report.findings.filter((f) => f.level === 'ok').length >= 8);
    assert.ok(report.checklist.android.some((c) => c.includes('android.permission.health.WRITE_WEIGHT')));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('missing iOS usage descriptions and entitlements are errors', () => {
  const dir = project((d) => {
    edit(path.join(d, 'ios/App/Info.plist'), /<key>NSHealthUpdateUsageDescription<\/key>\s*<string>[^<]*<\/string>/, '');
    edit(path.join(d, 'ios/App/App.entitlements'), /<key>com.apple.developer.healthkit.background-delivery<\/key>\s*<true\/>/, '');
  });
  try {
    const found = errors(dir);
    assert.ok(found.some((m) => m.startsWith('NSHealthUpdateUsageDescription is missing')), found.join('\n'));
    assert.ok(found.some((m) => m.includes('background-delivery entitlement is missing')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('Android: undeclared permissions, missing rationale, low minSdk and invisible Health Connect are errors', () => {
  const dir = project((d) => {
    const manifest = path.join(d, 'android/app/src/main/AndroidManifest.xml');
    edit(manifest, '<uses-permission android:name="android.permission.health.WRITE_WEIGHT"/>', '');
    edit(manifest, '<action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE"/>', '');
    edit(manifest, '<package android:name="com.google.android.apps.healthdata"/>', '');
    edit(path.join(d, 'android/gradle.properties'), 'android.minSdkVersion=26', 'android.minSdkVersion=24');
  });
  try {
    const found = errors(dir);
    assert.ok(found.some((m) => m.includes('WRITE_WEIGHT')), found.join('\n'));
    assert.ok(found.some((m) => m.includes('ACTION_SHOW_PERMISSIONS_RATIONALE')), found.join('\n'));
    assert.ok(found.some((m) => m.includes('minSdkVersion is 24')), found.join('\n'));
    assert.ok(found.some((m) => m.includes('com.google.android.apps.healthdata')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('configuration mistakes are reported before any native check', () => {
  const dir = project((d) => {
    const file = path.join(d, 'app.json');
    const json = JSON.parse(readFileSync(file, 'utf8'));
    json.expo.plugins[0][1].write = ['weight', 'apple_stand_hour', 'stepz'];
    writeFileSync(file, JSON.stringify(json));
  });
  try {
    const report = diagnose(dir);
    const messages = report.findings.map((f) => `${f.level}: ${f.message}`);
    assert.ok(messages.some((m) => m.startsWith('error: unknown health types: stepz')), messages.join('\n'));
    assert.ok(messages.some((m) => m.startsWith('error: "apple_stand_hour" is listed under write')), messages.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('a project without native directories is told to prebuild', () => {
  const dir = project((d) => {
    rmSync(path.join(d, 'ios'), { recursive: true });
    rmSync(path.join(d, 'android'), { recursive: true });
  });
  try {
    assert.ok(diagnose(dir).findings.some((f) => f.message.includes('no ios/ or android/ directory')));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

/** Sets (or, with undefined, removes) options of the @healthspec/expo plugin in the fixture's app.json. */
function setOptions(dir: string, options: Record<string, unknown>, infoPlist?: Record<string, string>) {
  const file = path.join(dir, 'app.json');
  const json = JSON.parse(readFileSync(file, 'utf8'));
  const props = json.expo.plugins[0][1];
  for (const [key, value] of Object.entries(options)) {
    if (value === undefined) delete props[key];
    else props[key] = value;
  }
  if (infoPlist) json.expo.ios.infoPlist = infoPlist;
  writeFileSync(file, JSON.stringify(json));
}
const removeNative = (dir: string, ...platforms: ('ios' | 'android')[]) => platforms.forEach((p) => rmSync(path.join(dir, p), { recursive: true }));
const findings = (dir: string) => diagnose(dir).findings.map((f) => `${f.level} ${f.area}: ${f.message}`);
const PRIVACY_URL = 'https://example.com/privacy';

/** What prebuild changes in the manifest when privacyPolicyUrl is set (captured from `expo prebuild` of the example). */
function applyPrivacyPolicyPrebuild(dir: string) {
  setOptions(dir, { privacyPolicyUrl: PRIVACY_URL });
  const manifest = path.join(dir, 'android/app/src/main/AndroidManifest.xml');
  edit(manifest, '<meta-data android:name="expo.modules.updates.ENABLED"', `<meta-data android:name="dev.healthspec.PRIVACY_POLICY_URL" android:value="${PRIVACY_URL}"/>\n    <meta-data android:name="expo.modules.updates.ENABLED"`);
  edit(
    manifest,
    /(\s*)<intent-filter>\s*<action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE"\/>\s*<\/intent-filter>\s*<\/activity>/,
    '\n    </activity>\n    <activity android:name="dev.healthspec.expo.PermissionsRationaleActivity" android:exported="true" android:theme="@android:style/Theme.Translucent.NoTitleBar">\n      <intent-filter>\n        <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE"/>\n      </intent-filter>\n    </activity>',
  );
  edit(manifest, 'android:targetActivity=".MainActivity"', 'android:targetActivity="dev.healthspec.expo.PermissionsRationaleActivity"');
}

test('Android: privacyPolicyUrl, as prebuild writes it, is clean', () => {
  const dir = project(applyPrivacyPolicyPrebuild);
  try {
    const manifest = readFileSync(path.join(dir, 'android/app/src/main/AndroidManifest.xml'), 'utf8');
    assert.match(manifest, /<activity android:name="\.MainActivity"[^]*?<\/activity>/);
    assert.doesNotMatch(manifest.match(/<activity android:name="\.MainActivity"[^]*?<\/activity>/)![0], /ACTION_SHOW_PERMISSIONS_RATIONALE/, 'the rationale filter moves off MainActivity');
    const found = findings(dir);
    assert.deepEqual(found.filter((f) => f.startsWith('error')), []);
    assert.ok(found.includes('ok android: permissions rationale intent filter (Android 13 and lower)'), found.join('\n'));
    assert.ok(found.includes('ok android: the privacy policy link opens privacyPolicyUrl'), found.join('\n'));
    assert.ok(!found.some((f) => f.includes('"privacy policy" link to your main activity')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('Android: without privacyPolicyUrl the rationale filter is fine but the policy link is a warning', () => {
  const dir = project();
  try {
    const found = findings(dir);
    assert.ok(found.includes('ok android: permissions rationale intent filter (Android 13 and lower)'), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith('warning android: Health Connect sends the "privacy policy" link')), found.join('\n'));
    assert.ok(!found.some((f) => f.startsWith('error')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('the CLI exits 0 for a clean project with privacyPolicyUrl and 1 when the rationale filter is missing', () => {
  const cli = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'index.ts');
  const run = (dir: string) => spawnSync(process.execPath, ['--import', 'tsx', cli, 'doctor', dir], { encoding: 'utf8' });
  const clean = project(applyPrivacyPolicyPrebuild);
  const broken = project((d) => edit(path.join(d, 'android/app/src/main/AndroidManifest.xml'), '<action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE"/>', ''));
  try {
    const ok = run(clean);
    assert.equal(ok.status, 0, ok.stdout + ok.stderr);
    assert.match(ok.stdout, /0 error\(s\)/);
    const bad = run(broken);
    assert.equal(bad.status, 1, bad.stdout + bad.stderr);
    assert.match(bad.stdout, /no activity handles androidx\.health\.ACTION_SHOW_PERMISSIONS_RATIONALE/);
  } finally {
    rmSync(clean, { recursive: true });
    rmSync(broken, { recursive: true });
  }
});

test('without native directories, the plugin options are checked instead (EAS builds)', () => {
  const dir = project((d) => {
    removeNative(d, 'ios', 'android');
    setOptions(d, { privacyPolicyUrl: PRIVACY_URL });
  });
  try {
    const found = findings(dir);
    assert.deepEqual(found.filter((f) => f.startsWith('error')), []);
    assert.ok(found.includes('ok ios: NSHealthShareUsageDescription (from the plugin options)'), found.join('\n'));
    assert.ok(found.includes('ok ios: NSHealthUpdateUsageDescription (from the plugin options)'), found.join('\n'));
    assert.ok(found.includes('ok android: the privacy policy link will open privacyPolicyUrl (from the plugin options)'), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith('warning config: no ios/ or android/ directory — only the plugin options were checked')), found.join('\n'));
    assert.equal(found.filter((f) => f.startsWith('warning')).length, 1, found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('without native directories, missing descriptions and privacy policy are warnings', () => {
  const dir = project((d) => {
    removeNative(d, 'ios', 'android');
    setOptions(d, { healthShareUsageDescription: undefined, healthUpdateUsageDescription: undefined });
  });
  try {
    const found = findings(dir);
    assert.ok(found.some((f) => f.startsWith("warning ios: NSHealthShareUsageDescription will be the plugin's placeholder text")), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith("warning ios: NSHealthUpdateUsageDescription will be the plugin's placeholder text")), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith('warning android: Health Connect sends the "privacy policy" link')), found.join('\n'));
    assert.deepEqual(found.filter((f) => f.startsWith('error')), []);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('without native directories, placeholder or empty descriptions and a non-https policy URL are caught', () => {
  const dir = project((d) => {
    removeNative(d, 'ios', 'android');
    setOptions(d, {
      healthShareUsageDescription: 'This app reads your health data to show your activity, vitals and sleep.',
      healthUpdateUsageDescription: ' ',
      privacyPolicyUrl: 'http://example.com/privacy',
    });
  });
  try {
    const found = findings(dir);
    assert.ok(found.includes("warning ios: healthShareUsageDescription is the plugin's placeholder text"), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith('error ios: healthUpdateUsageDescription is empty')), found.join('\n'));
    assert.ok(found.some((f) => f.startsWith('error config: privacyPolicyUrl must be an https URL')), found.join('\n'));
    assert.ok(!found.some((f) => f.startsWith('ok android: the privacy policy link')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('without ios/, descriptions set through ios.infoPlist count, as the plugin keeps them', () => {
  const dir = project((d) => {
    removeNative(d, 'ios');
    setOptions(d, { healthShareUsageDescription: undefined, healthUpdateUsageDescription: undefined }, {
      NSHealthShareUsageDescription: 'Reads your steps to show a weekly chart.',
      NSHealthUpdateUsageDescription: 'Saves the weight you enter.',
    });
  });
  try {
    const found = findings(dir);
    assert.ok(found.includes('ok ios: NSHealthShareUsageDescription (from the plugin options)'), found.join('\n'));
    assert.ok(found.includes('ok ios: NSHealthUpdateUsageDescription (from the plugin options)'), found.join('\n'));
    // android/ is still there, so Android is checked from the manifest, not the options.
    assert.ok(found.includes('ok android: permissions rationale intent filter (Android 13 and lower)'), found.join('\n'));
    assert.ok(!found.some((f) => f.includes('(from the plugin options)') && f.includes('android')), found.join('\n'));
    assert.ok(!found.some((f) => f.includes('no ios/ or android/ directory')), found.join('\n'));
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('the plist reader handles nested dictionaries and arrays', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'healthspec-plist-'));
  try {
    const file = path.join(dir, 'Info.plist');
    writeFileSync(file, `<?xml version="1.0"?><plist version="1.0"><dict>
      <key>NSAppTransportSecurity</key><dict><key>NSExceptionDomains</key><dict><key>localhost</key><dict><key>NSHealthShareUsageDescription</key><string>nested</string></dict></dict></dict>
      <key>com.apple.developer.healthkit.access</key><array><string>health-records</string></array>
      <key>NSHealthShareUsageDescription</key><string>Reads &amp; shows steps</string>
      <key>Empty</key><string/><key>On</key><true/><key>Count</key><integer>3</integer>
    </dict></plist>`);
    const plist = readPlist(file);
    assert.equal(plist['NSHealthShareUsageDescription'], 'Reads & shows steps', 'a nested key must not shadow the top-level one');
    assert.deepEqual(plist['com.apple.developer.healthkit.access'], ['health-records']);
    assert.deepEqual([plist['Empty'], plist['On'], plist['Count']], ['', true, 3]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('mapping describes both platforms and warns about non-interchangeable counterparts', () => {
  const text = describeMapping('hrv_sdnn');
  assert.match(text, /HKQuantityTypeIdentifierHeartRateVariabilitySDNN/);
  assert.match(text, /Android Health Connect\n {2}not available/);
  assert.match(text, /hrv_rmssd — NOT interchangeable/);
  assert.match(describeMapping('skin_temperature'), /needs feature: HealthConnectFeatures\.FEATURE_SKIN_TEMPERATURE/);
  assert.throws(() => describeMapping('heartrate'), /did you mean/);
});
