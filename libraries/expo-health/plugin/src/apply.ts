/**
 * Pure manifest/plist transformations — kept free of expo/config-plugins so they can be unit-tested in Node.
 */
import { HEALTH_CONNECT_BACKGROUND_PERMISSION, HEALTH_CONNECT_HISTORY_PERMISSION, HEALTH_TYPES, PERMISSIONS, type HealthType } from './generated/permissions.js';

export interface HealthSpecPluginProps {
  /** Types the app reads; 'all' for every spec type. */
  read?: HealthType[] | 'all';
  /** Types the app writes; 'all' for every writable type. */
  write?: HealthType[] | 'all';
  /** Read while backgrounded (HealthKit background-delivery entitlement, Health Connect background permission). */
  background?: boolean;
  /** Read Health Connect data older than 30 days. No effect on iOS. */
  history?: boolean;
  healthShareUsageDescription?: string;
  healthUpdateUsageDescription?: string;
  /** HealthKit clinical records entitlement. Off by default. */
  clinicalRecords?: boolean;
  healthClinicalRecordsUsageDescription?: string;
  /**
   * Your privacy policy (https). Health Connect opens it from the permission screen, and Android 16 revokes health
   * permissions from apps that cannot show one. With it set, the module's own activity opens this URL; without it,
   * the intent goes to your main activity, which must show the policy itself.
   */
  privacyPolicyUrl?: string;
}

export interface ResolvedProps extends HealthSpecPluginProps {
  readTypes: HealthType[];
  writeTypes: HealthType[];
}

export const HEALTH_CONNECT_PACKAGE = 'com.google.android.apps.healthdata';
export const RATIONALE_ACTION = 'androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE';
export const VIEW_USAGE_ACTION = 'android.intent.action.VIEW_PERMISSION_USAGE';
export const HEALTH_PERMISSIONS_CATEGORY = 'android.intent.category.HEALTH_PERMISSIONS';
/** The module's activity that opens `privacyPolicyUrl`, and the meta-data key it reads the URL from. */
export const RATIONALE_ACTIVITY = 'dev.healthspec.expo.PermissionsRationaleActivity';
export const PRIVACY_POLICY_META = 'dev.healthspec.PRIVACY_POLICY_URL';
export const DEFAULT_SHARE_DESCRIPTION = 'This app reads your health data to show your activity, vitals and sleep.';
export const DEFAULT_UPDATE_DESCRIPTION = 'This app saves the health data you record back to your health store.';
export const DEFAULT_CLINICAL_DESCRIPTION = 'This app reads your health records to show them alongside your other health data.';
/** Health Connect's client library requires API 26. */
export const MIN_SDK_VERSION = 26;

export function resolveProps(props: HealthSpecPluginProps | undefined): ResolvedProps {
  const p = props ?? {};
  const resolve = (value: HealthType[] | 'all' | undefined, writable: boolean): HealthType[] => {
    if (value === 'all') return HEALTH_TYPES.filter((t) => !writable || Boolean(PERMISSIONS[t].healthkit?.write || PERMISSIONS[t].healthconnect?.write));
    return value ?? [];
  };
  const readTypes = resolve(p.read, false);
  const writeTypes = resolve(p.write, true);
  const unknown = [...readTypes, ...writeTypes].filter((t) => !HEALTH_TYPES.includes(t));
  if (unknown.length) throw new Error(`[@healthspec/expo] unknown health types in plugin config: ${unknown.join(', ')}`);
  if (p.privacyPolicyUrl !== undefined && !/^https:\/\/[^\s]+$/.test(p.privacyPolicyUrl)) {
    throw new Error(`[@healthspec/expo] privacyPolicyUrl must be an https URL, got "${p.privacyPolicyUrl}"`);
  }
  return { ...p, readTypes, writeTypes };
}

/** Health Connect runtime permissions the manifest must declare. */
export function androidPermissions(props: ResolvedProps): string[] {
  const out = new Set<string>();
  for (const t of props.readTypes) {
    const p = PERMISSIONS[t].healthconnect?.read;
    if (p) out.add(p);
  }
  for (const t of props.writeTypes) {
    const p = PERMISSIONS[t].healthconnect?.write;
    if (p) out.add(p);
  }
  if (props.background) out.add(HEALTH_CONNECT_BACKGROUND_PERMISSION);
  if (props.history) out.add(HEALTH_CONNECT_HISTORY_PERMISSION);
  return [...out].sort();
}

export function applyEntitlements(entitlements: Record<string, unknown>, props: ResolvedProps): Record<string, unknown> {
  entitlements['com.apple.developer.healthkit'] = true;
  if (props.background) entitlements['com.apple.developer.healthkit.background-delivery'] = true;
  if (props.clinicalRecords) entitlements['com.apple.developer.healthkit.access'] = ['health-records'];
  return entitlements;
}

/**
 * HealthKit raises an uncatchable exception — a crash, not an error — when an app requests access without the
 * matching usage description. The update description is therefore always present: a write request can come from
 * code the plugin configuration does not describe.
 */
export function applyInfoPlist(plist: Record<string, unknown>, props: ResolvedProps): Record<string, unknown> {
  plist['NSHealthShareUsageDescription'] = props.healthShareUsageDescription ?? plist['NSHealthShareUsageDescription'] ?? DEFAULT_SHARE_DESCRIPTION;
  plist['NSHealthUpdateUsageDescription'] = props.healthUpdateUsageDescription ?? plist['NSHealthUpdateUsageDescription'] ?? DEFAULT_UPDATE_DESCRIPTION;
  // Read by the native module: background delivery also needs the entitlement applyEntitlements adds.
  if (props.background) plist['HealthSpecBackgroundDelivery'] = true;
  else delete plist['HealthSpecBackgroundDelivery'];
  if (props.clinicalRecords) {
    plist['NSHealthClinicalHealthRecordsShareUsageDescription'] =
      props.healthClinicalRecordsUsageDescription ?? plist['NSHealthClinicalHealthRecordsShareUsageDescription'] ?? DEFAULT_CLINICAL_DESCRIPTION;
  }
  return plist;
}

/** The subset of expo/config-plugins' gradle.properties model this plugin touches. */
export type GradleProperty = { type: 'property'; key: string; value: string } | { type: 'comment'; value: string } | { type: 'empty' };

/** Raises `android.minSdkVersion` (the property expo-build-properties also writes) to what Health Connect needs. */
export function applyGradleProperties(properties: GradleProperty[]): GradleProperty[] {
  const existing = properties.find((p): p is Extract<GradleProperty, { type: 'property' }> => p.type === 'property' && p.key === 'android.minSdkVersion');
  if (!existing) {
    properties.push({ type: 'property', key: 'android.minSdkVersion', value: String(MIN_SDK_VERSION) });
  } else if (!(Number(existing.value) >= MIN_SDK_VERSION)) {
    existing.value = String(MIN_SDK_VERSION);
  }
  return properties;
}

// Minimal structural view of the xml2js manifest that expo/config-plugins hands us.
interface Attr {
  $: Record<string, string>;
}
interface IntentFilter {
  action?: Attr[];
  category?: Attr[];
}
export interface ManifestActivity extends Attr {
  'intent-filter'?: IntentFilter[];
}
export interface ManifestApplication extends Attr {
  activity?: ManifestActivity[];
  'meta-data'?: Attr[];
  'activity-alias'?: Array<Attr & { 'intent-filter'?: IntentFilter[] }>;
}
export interface ManifestLike {
  manifest: {
    'uses-permission'?: Attr[];
    queries?: Array<{ package?: Attr[] }>;
    application?: ManifestApplication[];
  };
}

/** Adds permissions, package visibility, the rationale intent filter and the Android 14 usage alias. */
export function applyAndroidManifest(manifest: ManifestLike, props: ResolvedProps, mainActivity: ManifestActivity, application: ManifestApplication): ManifestLike {
  const root = manifest.manifest;
  root['uses-permission'] ??= [];
  for (const name of androidPermissions(props)) {
    if (!root['uses-permission'].some((p) => p.$['android:name'] === name)) root['uses-permission'].push({ $: { 'android:name': name } });
  }

  root.queries ??= [];
  if (!root.queries.some((q) => q.package?.some((p) => p.$['android:name'] === HEALTH_CONNECT_PACKAGE))) {
    root.queries.push({ package: [{ $: { 'android:name': HEALTH_CONNECT_PACKAGE } }] });
  }

  // The permission screen's "privacy policy" link: ACTION_SHOW_PERMISSIONS_RATIONALE up to Android 13, the
  // VIEW_PERMISSION_USAGE alias from Android 14. Both go to the module's activity when there is a URL to open.
  const hasRationale = (a: { 'intent-filter'?: IntentFilter[] }) => a['intent-filter']?.some((f) => f.action?.some((x) => x.$['android:name'] === RATIONALE_ACTION)) ?? false;
  application.activity ??= [];
  application['meta-data'] ??= [];
  application['meta-data'] = application['meta-data'].filter((m) => m.$['android:name'] !== PRIVACY_POLICY_META);
  application.activity = application.activity.filter((a) => a.$['android:name'] !== RATIONALE_ACTIVITY);
  let target: string;
  if (props.privacyPolicyUrl) {
    mainActivity['intent-filter'] = (mainActivity['intent-filter'] ?? []).filter((f) => !f.action?.some((x) => x.$['android:name'] === RATIONALE_ACTION));
    application.activity.push({
      $: { 'android:name': RATIONALE_ACTIVITY, 'android:exported': 'true', 'android:theme': '@android:style/Theme.Translucent.NoTitleBar' },
      'intent-filter': [{ action: [{ $: { 'android:name': RATIONALE_ACTION } }] }],
    });
    application['meta-data'].push({ $: { 'android:name': PRIVACY_POLICY_META, 'android:value': props.privacyPolicyUrl } });
    target = RATIONALE_ACTIVITY;
  } else {
    mainActivity['intent-filter'] ??= [];
    if (!hasRationale(mainActivity)) mainActivity['intent-filter'].push({ action: [{ $: { 'android:name': RATIONALE_ACTION } }] });
    target = mainActivity.$['android:name'] ?? '.MainActivity';
  }

  application['activity-alias'] = (application['activity-alias'] ?? []).filter((a) => a.$['android:name'] !== 'ViewPermissionUsageActivity');
  application['activity-alias'].push({
    $: {
      'android:name': 'ViewPermissionUsageActivity',
      'android:exported': 'true',
      'android:targetActivity': target,
      'android:permission': 'android.permission.START_VIEW_PERMISSION_USAGE',
    },
    'intent-filter': [{ action: [{ $: { 'android:name': VIEW_USAGE_ACTION } }], category: [{ $: { 'android:name': HEALTH_PERMISSIONS_CATEGORY } }] }],
  });
  return manifest;
}
