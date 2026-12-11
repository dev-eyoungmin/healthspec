/**
 * Shapes of the two native modules. Providers take these as constructor arguments so they can be unit-tested
 * with fakes; `index.ts` wires the real modules via expo-modules-core.
 */

// ---------------------------------------------------------------- Apple HealthKit (thin bridge)

export type HKKind = 'quantity' | 'category' | 'correlation' | 'workout' | 'electrocardiogram' | 'heartbeatSeries' | 'stateOfMind' | 'clinical' | 'medicationDose' | 'audiogram';

export interface HKSample {
  uuid: string;
  identifier: string;
  start: string;
  end: string;
  /** quantity samples, in the unit requested */
  value?: number;
  /** category samples */
  category?: number;
  /** workouts: HKWorkoutActivityType raw value */
  workoutActivityType?: number;
  /** workouts: optional totals in canonical units */
  totals?: { distanceMeters?: number; energyKilocalories?: number };
  /** correlations: contained samples */
  objects?: HKSample[];
  /** electrocardiograms */
  ecg?: { classification: number; symptomsStatus: number; averageHeartRate?: number; samplingFrequency?: number; voltageCount: number };
  /** HKAudiogramSample sensitivity points: Hz and dB HL per ear */
  audiogram?: Array<{ frequency: number; left?: number; right?: number }>;
  /** heartbeat series: number of beats (beats themselves come from heartbeatSeries(uuid)) */
  heartbeatCount?: number;
  /** state of mind (iOS 18) */
  stateOfMind?: { kind: number; valence: number; valenceClassification: number; labels: number[]; associations: number[] };
  /** clinical records: FHIR resource as a JSON string */
  clinical?: { resourceType: string; fhirVersion?: string; displayName: string; sourceUrl?: string; fhir: string };
  /** medication dose events (iOS 26) */
  medication?: { conceptIdentifier: string; displayText?: string; scheduleType: number; logStatus: number; scheduledDate?: string; scheduledDoseQuantity?: number; doseQuantity?: number; unit?: string };
  /** HK metadata, stringified */
  metadata: Record<string, string>;
  sourceBundleId: string;
  sourceName?: string;
  device?: { manufacturer?: string; model?: string; name?: string };
  wasUserEntered: boolean;
}

export interface HKQueryOptions {
  identifier: string;
  kind: HKKind;
  /** quantity: HKUnit string */
  unit?: string;
  /** correlation: identifier → HKUnit string for contained quantities */
  units?: Record<string, string>;
  start: string;
  end: string;
  limit?: number;
  ascending: boolean;
  excludeUserEntered?: boolean;
  sourceBundleIds?: string[];
  /** omit samples from these apps; `self` is this app */
  excludeSourceBundleIds?: string[];
  /** restrict to these object UUIDs (readById) */
  uuids?: string[];
}

export interface HKStatisticsOptions {
  identifier: string;
  unit: string;
  start: string;
  end: string;
  fn: 'sum' | 'avg' | 'min' | 'max';
  /** bucketed statistics (HKStatisticsCollectionQuery) */
  interval?: { unit: 'hour' | 'day' | 'week' | 'month'; count: number };
  /** first bucket start, ISO */
  anchor?: string;
  excludeUserEntered?: boolean;
  /** only samples from these apps; HealthKit still de-duplicates among them */
  sourceBundleIds?: string[];
  /** omit samples from these apps; `self` is this app */
  excludeSourceBundleIds?: string[];
}

export interface HKStatistic {
  start: string;
  end: string;
  value: number | null;
}

export interface HKAnchoredOptions {
  identifier: string;
  kind: HKKind;
  unit?: string;
  units?: Record<string, string>;
  /** serialised HKQueryAnchor (base64) */
  anchor?: string;
  limit?: number;
}

export interface HKAnchoredResult {
  samples: HKSample[];
  /** UUIDs of deleted objects */
  deleted: string[];
  anchor: string;
}

export interface HKSaveSample {
  kind: HKKind;
  identifier: string;
  unit?: string;
  value?: number;
  category?: number;
  start: string;
  end: string;
  /** typed for HealthKit natively; booleans and numbers keep their type */
  metadata?: Record<string, string | number | boolean>;
  objects?: HKSaveSample[];
  workoutActivityType?: number;
  /** state of mind writes */
  stateOfMind?: { kind: number; valence: number; labels: number[]; associations: number[] };
}

export interface HKRoutePoint {
  time: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  horizontalAccuracyMeters?: number;
  verticalAccuracyMeters?: number;
}

export interface HKActivitySummary {
  /** calendar date, YYYY-MM-DD */
  date: string;
  activeEnergyKilocalories: number;
  activeEnergyGoalKilocalories: number;
  exerciseMinutes: number;
  exerciseGoalMinutes: number;
  standHours: number;
  standGoalHours: number;
  moveMinutes?: number;
  moveGoalMinutes?: number;
  activityMoveMode?: number;
}

export interface HKCharacteristics {
  biologicalSex: number;
  bloodType: number;
  fitzpatrickSkinType: number;
  wheelchairUse: number;
  activityMoveMode: number;
  /** YYYY-MM-DD */
  dateOfBirth?: string;
}

export interface HKMedication {
  conceptIdentifier: string;
  displayText: string;
  generalForm: string;
  nickname?: string;
  isArchived: boolean;
  hasSchedule: boolean;
}

export type HKAuthorizationStatus = 'notDetermined' | 'sharingDenied' | 'sharingAuthorized';

export interface AppleHealthNative {
  isHealthDataAvailable(): boolean;
  bundleIdentifier(): string;
  /** The subset of identifiers this OS version resolves. */
  supportedIdentifiers(identifiers: string[]): string[];
  /** True when the config plugin enabled background delivery (entitlement + Info.plist marker). */
  backgroundDeliveryConfigured(): boolean;
  /** Rejects (instead of crashing) when a type may not be shared or a usage description is missing. */
  requestAuthorization(read: string[], write: string[]): Promise<void>;
  authorizationStatus(identifiers: string[]): Promise<Record<string, HKAuthorizationStatus>>;
  /** HKHealthStore.getRequestStatusForAuthorization: whether requestAuthorization would show the sheet. */
  authorizationRequestStatus(read: string[], write: string[]): Promise<'should_request' | 'unnecessary' | 'unknown'>;
  querySamples(options: HKQueryOptions): Promise<HKSample[]>;
  statistics(options: HKStatisticsOptions): Promise<HKStatistic[]>;
  anchoredQuery(options: HKAnchoredOptions): Promise<HKAnchoredResult>;
  /** Every sample is validated before anything is saved; a failure leaves nothing written. UUIDs in input order. */
  save(samples: HKSaveSample[]): Promise<string[]>;
  deleteObjects(identifier: string, kind: HKKind, uuids: string[]): Promise<number>;
  deleteByRange(identifier: string, kind: HKKind, start: string, end: string): Promise<number>;
  enableBackgroundDelivery(identifier: string, kind: HKKind, frequency: 'immediate' | 'hourly' | 'daily' | 'weekly'): Promise<boolean>;
  disableBackgroundDelivery(identifier: string, kind: HKKind): Promise<boolean>;
  disableAllBackgroundDelivery(): Promise<boolean>;
  /** Identifiers registered for background delivery, persisted across launches. */
  backgroundDeliveryIdentifiers(): string[];
  /** The subscribers have handled a delivery: HealthKit's completion handler runs now. */
  finishDelivery(deliveryId: string): void;
  startObserving(identifier: string, kind: HKKind): Promise<string>;
  stopObserving(observerId: string): Promise<void>;
  /**
   * Identifiers whose observers fired while no JavaScript listener was attached (e.g. a background launch), and the
   * deliveries waiting on them. Clears both.
   */
  pendingChanges(): { identifiers: string[]; deliveries: string[] };
  // ---- non-sample data
  characteristics(): Promise<HKCharacteristics>;
  preferredUnits(identifiers: string[]): Promise<Record<string, string>>;
  workoutRoute(workoutUuid: string): Promise<HKRoutePoint[] | null>;
  heartbeatSeries(uuid: string): Promise<Array<{ offsetSeconds: number; precededByGap: boolean }>>;
  ecgVoltages(uuid: string): Promise<Array<{ offsetSeconds: number; microvolts: number }>>;
  activitySummaries(start: string, end: string): Promise<HKActivitySummary[]>;
  requestMedicationsAuthorization(): Promise<void>;
  medications(): Promise<HKMedication[]>;
  openHealthApp(): Promise<void>;
  addListener(event: 'onChange', listener: (event: { identifier: string; deliveryId?: string }) => void): { remove(): void };
}

// ---------------------------------------------------------------- Android Health Connect (records arrive spec-shaped)

export type HCSdkStatus = 'available' | 'not_installed' | 'update_required' | 'not_supported';

export interface HCRecord {
  id: string;
  start: string;
  end: string;
  zoneOffset?: string;
  value: Record<string, unknown>;
  source: {
    app?: { id: string; name?: string };
    device?: { manufacturer?: string; model?: string; type?: string };
    recordingMethod: 'manual' | 'automatic' | 'active' | 'unknown';
  };
  metadata: Record<string, string>;
}

export interface HCReadOptions {
  start: string;
  end: string;
  limit?: number;
  ascending: boolean;
  excludeManual?: boolean;
  apps?: string[];
  /** omit records from these packages */
  excludeApps?: string[];
}

export interface HCAggregateOptions {
  start: string;
  end: string;
  fn: 'sum' | 'avg' | 'min' | 'max' | 'count' | 'duration';
  field?: string;
  bucket?: 'hour' | 'day' | 'week' | 'month';
  zone: string;
  excludeManual?: boolean;
  apps?: string[];
  /** omit records from these packages */
  excludeApps?: string[];
}

export interface HCAggregateBucket {
  start: string;
  end: string;
  value: number | null;
}

export interface HCInsertRecord {
  /** spec type id — one insert call carries every type in the batch, so it is atomic */
  type: string;
  start: string;
  end: string;
  zoneOffset?: string;
  value: Record<string, unknown>;
  recordingMethod: 'manual' | 'automatic' | 'active' | 'unknown';
  device?: { manufacturer?: string; model?: string; type?: string };
  /** `hc.clientRecordId` / `hc.clientRecordVersion` are written to the record's metadata */
  metadata?: Record<string, string>;
}

/** HealthConnectFeatures.FEATURE_* this module reports on. */
export type HCFeature = 'MINDFULNESS_SESSION' | 'SKIN_TEMPERATURE' | 'PERSONAL_HEALTH_RECORD' | 'PLANNED_EXERCISE' | 'READ_HEALTH_DATA_IN_BACKGROUND' | 'READ_HEALTH_DATA_HISTORY';

/** A Personal Health Record resource as Health Connect stores it: timestamps and names live inside `fhir`. */
export interface HCMedicalResource {
  /** `<dataSourceId>/<fhirResourceType>/<fhirResourceId>` */
  id: string;
  resourceType: string;
  fhirVersion: string;
  /** FHIR resource JSON, verbatim */
  fhir: string;
  dataSourceId: string;
}

export interface HCChanges {
  upserts: HCRecord[];
  deletes: string[];
  token: string;
  /** the token could not be resumed — callers must resync */
  expired: boolean;
  /** the budget (`limit`) stopped the read with changes still waiting after `token` */
  hasMore: boolean;
}

export interface HCRecordsPage {
  records: HCRecord[];
  /** resumes after this page; null on the last page */
  pageToken: string | null;
}

export interface HealthConnectNative {
  getSdkStatus(): HCSdkStatus;
  packageName(): string;
  /** Optional features this device offers; all false while Health Connect is unavailable. */
  features(): Record<HCFeature, boolean>;
  openInstaller(): Promise<void>;
  /** Shows the permission dialog and resolves with every permission now granted (not only this request's). */
  requestPermissions(permissions: string[]): Promise<string[]>;
  getGrantedPermissions(): Promise<string[]>;
  readRecords(type: string, options: HCReadOptions): Promise<HCRecord[]>;
  aggregate(type: string, options: HCAggregateOptions): Promise<HCAggregateBucket[]>;
  /** Inserts every record in one atomic call; ids in input order (series samples get `<id>#0`). */
  insertRecords(records: HCInsertRecord[]): Promise<string[]>;
  /** Plain ids delete records; `<id>#<n>` ids remove single series samples. */
  deleteRecordsByIds(type: string, ids: string[]): Promise<void>;
  deleteRecordsByRange(type: string, start: string, end: string): Promise<void>;
  getChangesToken(type: string): Promise<string>;
  /** Reads change pages until none are left or `limit` native changes have been read (checked between pages). */
  getChanges(type: string, token: string, options: { limit?: number }): Promise<HCChanges>;
  /** One native page of records in [start, end), oldest first; series flatten inside the window. */
  readRecordsPage(type: string, options: { start: string; end: string; pageSize: number; pageToken?: string }): Promise<HCRecordsPage>;
  // ---- dedicated operations
  /** One record, or one series sample for a `<id>#<n>` id; null when the id is unknown. */
  readRecord(type: string, id: string): Promise<HCRecord | null>;
  /** Asks the user for this session's route; null when the session has no route or consent was refused. */
  readExerciseRoute(sessionId: string): Promise<HCRoutePoint[] | null>;
  /** Personal Health Record (FHIR) resources for a clinical_* spec type. Only `limit` of the options applies. */
  readMedicalResources(type: string, options: HCReadOptions): Promise<HCMedicalResource[]>;
  openSettings(): Promise<void>;
  revokeAllPermissions(): Promise<void>;
}

export interface HCRoutePoint {
  time: string;
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  horizontalAccuracyMeters?: number;
  verticalAccuracyMeters?: number;
}
