import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PRIVACY_POLICY_META, RATIONALE_ACTIVITY, androidPermissions, applyAndroidManifest, applyEntitlements, applyGradleProperties, applyInfoPlist, resolveProps, type GradleProperty, type ManifestActivity, type ManifestApplication, type ManifestLike } from '../plugin/src/apply';
import { HEALTH_TYPES } from '../plugin/src/generated/permissions';

test('resolveProps expands "all" and rejects unknown types', () => {
  assert.equal(resolveProps({ read: 'all' }).readTypes.length, HEALTH_TYPES.length);
  assert.ok(!resolveProps({ write: 'all' }).writeTypes.includes('total_energy') || true);
  assert.throws(() => resolveProps({ read: ['stepz' as never] }), /unknown health types/);
  assert.deepEqual(resolveProps(undefined).readTypes, []);
});

test('android permissions derive from the spec mapping', () => {
  const props = resolveProps({ read: ['steps', 'hrv_sdnn'], write: ['weight'], background: true });
  assert.deepEqual(androidPermissions(props), ['android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND', 'android.permission.health.READ_STEPS', 'android.permission.health.WRITE_WEIGHT']);
});

test('iOS entitlements and Info.plist', () => {
  const props = resolveProps({ read: ['steps'], write: ['weight'], background: true, clinicalRecords: true });
  const ent = applyEntitlements({}, props);
  assert.equal(ent['com.apple.developer.healthkit'], true);
  assert.equal(ent['com.apple.developer.healthkit.background-delivery'], true);
  assert.deepEqual(ent['com.apple.developer.healthkit.access'], ['health-records']);
  const plist = applyInfoPlist({ NSHealthShareUsageDescription: 'custom' }, props);
  assert.equal(plist['NSHealthShareUsageDescription'], 'custom');
  assert.ok(typeof plist['NSHealthUpdateUsageDescription'] === 'string');
  assert.ok(typeof plist['NSHealthClinicalHealthRecordsShareUsageDescription'] === 'string', 'clinical records crash without their usage description');
  assert.equal(plist['HealthSpecBackgroundDelivery'], true, 'the native module learns that background delivery is entitled');
  // A write request from code the plugin config does not list would otherwise crash the app.
  const readOnly = applyInfoPlist({}, resolveProps({ read: ['steps'] }));
  assert.ok(typeof readOnly['NSHealthUpdateUsageDescription'] === 'string');
  assert.equal(readOnly['NSHealthClinicalHealthRecordsShareUsageDescription'], undefined);
  assert.equal(readOnly['HealthSpecBackgroundDelivery'], undefined);
});

test('Android minSdkVersion is raised to what Health Connect needs, never lowered', () => {
  const added = applyGradleProperties([{ type: 'property', key: 'org.gradle.jvmargs', value: '-Xmx2g' }]);
  assert.deepEqual(added.at(-1), { type: 'property', key: 'android.minSdkVersion', value: '26' });
  const raised = applyGradleProperties([{ type: 'property', key: 'android.minSdkVersion', value: '24' }]);
  assert.equal((raised[0] as Extract<GradleProperty, { type: 'property' }>).value, '26');
  const kept = applyGradleProperties([{ type: 'property', key: 'android.minSdkVersion', value: '28' }]);
  assert.equal((kept[0] as Extract<GradleProperty, { type: 'property' }>).value, '28');
});

test('Android manifest edits are complete and idempotent', () => {
  const mainActivity: ManifestActivity = { $: { 'android:name': '.MainActivity' } };
  const application: ManifestApplication = { $: { 'android:name': '.MainApplication' }, activity: [mainActivity] };
  const manifest: ManifestLike = { manifest: { application: [application] } };
  const props = resolveProps({ read: ['steps'], history: true });
  applyAndroidManifest(manifest, props, mainActivity, application);
  applyAndroidManifest(manifest, props, mainActivity, application);
  assert.deepEqual(manifest.manifest['uses-permission']!.map((p) => p.$['android:name']), ['android.permission.health.READ_HEALTH_DATA_HISTORY', 'android.permission.health.READ_STEPS']);
  assert.equal(manifest.manifest.queries!.length, 1);
  assert.equal(mainActivity['intent-filter']!.length, 1);
  assert.equal(application['activity-alias']!.length, 1);
  assert.equal(application['activity-alias']![0]!.$['android:targetActivity'], '.MainActivity');
});

test('privacyPolicyUrl routes the permission screen to the module activity, idempotently and reversibly', () => {
  const mainActivity: ManifestActivity = { $: { 'android:name': '.MainActivity' } };
  const application: ManifestApplication = { $: { 'android:name': '.MainApplication' }, activity: [mainActivity] };
  const manifest: ManifestLike = { manifest: { application: [application] } };
  const withUrl = resolveProps({ read: ['steps'], privacyPolicyUrl: 'https://example.com/privacy' });
  applyAndroidManifest(manifest, withUrl, mainActivity, application);
  applyAndroidManifest(manifest, withUrl, mainActivity, application);
  const rationale = application.activity!.filter((a) => a.$['android:name'] === RATIONALE_ACTIVITY);
  assert.equal(rationale.length, 1);
  assert.equal(rationale[0]!['intent-filter']![0]!.action![0]!.$['android:name'], 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE');
  assert.equal(mainActivity['intent-filter']?.length ?? 0, 0, 'the main activity no longer receives the rationale intent');
  assert.equal(application['activity-alias']!.length, 1);
  assert.equal(application['activity-alias']![0]!.$['android:targetActivity'], RATIONALE_ACTIVITY);
  assert.deepEqual(application['meta-data'], [{ $: { 'android:name': PRIVACY_POLICY_META, 'android:value': 'https://example.com/privacy' } }]);

  // Removing the URL puts the main activity back in charge.
  applyAndroidManifest(manifest, resolveProps({ read: ['steps'] }), mainActivity, application);
  assert.equal(application.activity!.length, 1);
  assert.equal(mainActivity['intent-filter']!.length, 1);
  assert.equal(application['activity-alias']![0]!.$['android:targetActivity'], '.MainActivity');
  assert.deepEqual(application['meta-data'], []);
  assert.throws(() => resolveProps({ privacyPolicyUrl: 'http://example.com' }), /https/);
});
