import type {
  AggregateFn,
  Availability,
  Capability,
  Cursor,
  ExerciseRouteRecord,
  HealthProfile,
  HealthRecord,
  HealthRecordOf,
  HealthSource,
  HealthType,
  PermissionStatus,
  PlatformId,
  TimeBucket,
} from '@healthspec/schema';

export type Instant = Date | string;

export interface SourceFilter {
  /** Omit records whose recordingMethod is `manual`. */
  excludeManual?: boolean;
  /** Only records written by these app ids (bundle identifier / package name). `'self'` is the calling app. */
  apps?: string[];
  /** Omit records written by these app ids. `'self'` is the calling app. Applied after `apps`. */
  excludeApps?: string[];
}

/** In `SourceFilter.apps` / `excludeApps`: the app making the call, whatever its bundle id or package name. */
export const SELF_APP = 'self';

/** SPEC §5.1 — the range is [start, end); interval records overlapping it are returned whole. */
export interface ReadQuery {
  start: Instant;
  end: Instant;
  sources?: SourceFilter;
  limit?: number;
  order?: 'asc' | 'desc';
}

/** SPEC §6 */
export interface AggregateQuery {
  start: Instant;
  end: Instant;
  fn: AggregateFn;
  bucket?: TimeBucket;
  /** IANA zone the buckets are evaluated in; defaults to the device zone. */
  zone?: string;
  sources?: SourceFilter;
  /** Value field for multi-field types; defaults to the type's first numeric field. */
  field?: string;
}

/** `aggregateMany`: several functions over the same buckets. */
export type AggregateManyQuery = Omit<AggregateQuery, 'fn'> & { fns: AggregateFn[] };

export interface AggregateManyResult {
  start: string;
  end: string;
  /** One entry per requested function; `null` for an empty bucket, as in `aggregate`. */
  values: Partial<Record<AggregateFn, number | null>>;
}

export interface AggregateResult {
  start: string;
  end: string;
  /** `null` when the bucket holds no data (SPEC §6.2). `duration` is in seconds. */
  value: number | null;
  /** Records that contributed to the bucket, when the platform reports it. */
  count?: number;
}

/** SPEC §3.2 */
export interface PermissionRequest {
  read?: HealthType[];
  write?: HealthType[];
  background?: boolean;
  history?: boolean;
  /** Read user characteristics (getProfile). HealthKit prompts for them; Health Connect has none. */
  profile?: boolean;
}

/**
 * Whether `requestPermissions` with the same request would show the platform's permission UI (SPEC §3.4).
 * `unknown` when the platform cannot tell.
 */
export type PermissionRequestStatus = 'should_request' | 'unnecessary' | 'unknown';

export interface PermissionResult {
  read: Partial<Record<HealthType, PermissionStatus>>;
  write: Partial<Record<HealthType, PermissionStatus>>;
  capabilities: Partial<Record<Capability, PermissionStatus>>;
}

/** SPEC §7 — both platforms need the type to delete, even by id. */
export type DeleteSelector = { type: HealthType; ids: string[] } | { type: HealthType; start: Instant; end: Instant };

export interface ChangesOptions {
  cursor?: Cursor;
  /**
   * A work budget, not a payload size (SPEC §8.1). A provider that pages stops at the first native page boundary at
   * or after `limit` changes and returns `hasMore: true`; the payload MAY exceed `limit` (a native page, or a
   * series record flattened into many samples, is never split). Without `limit` a call returns everything.
   */
  limit?: number;
}

/** SPEC §8.1 */
export interface ChangeSet<T extends HealthType = HealthType> {
  upserts: HealthRecordOf<T>[];
  deletes: string[];
  cursor: Cursor;
  /** true for every page of a snapshot (no cursor, or a cursor that resumes a snapshot) — not a delta. */
  snapshot: boolean;
  /** true when the provider stopped early because of `limit`: call again with `cursor` to continue. */
  hasMore: boolean;
}

export interface ChangeEvent {
  types: HealthType[];
}
/**
 * Called when the types changed. A handler that returns a promise keeps the platform's delivery open until it settles
 * (HealthKit background delivery waits for it, up to about 25 seconds), so the app can sync before it is suspended.
 */
export type ChangeHandler = (event: ChangeEvent) => unknown;
export type Unsubscribe = () => void;

/** SPEC §9 — a provider's promise to the conformance suite. */
export interface Capabilities {
  types: HealthType[];
  write: HealthType[];
  aggregate: boolean;
  changes: boolean;
  subscribe: boolean;
  background: boolean;
  history: boolean;
  /** getProfile() */
  profile: boolean;
  /** readRoute() */
  routes: boolean;
  /** readById() */
  readById: boolean;
  /** openSettings() */
  openSettings: boolean;
  /** revokePermissions() */
  revokePermissions: boolean;
  /** preferredUnits() */
  preferredUnits: boolean;
  /** permissionRequestStatus() */
  requestStatus: boolean;
  /** readRaw() / requestRawPermissions() */
  raw: boolean;
}

/**
 * readRaw: a platform data type by its native identifier, for data the specification does not model yet. Outside the
 * specification's guarantees: no canonical units unless you ask for one, no validation, no cross-platform meaning.
 */
export interface RawQuery {
  /** HealthKit: an HKQuantityTypeIdentifier… or HKCategoryTypeIdentifier… string. */
  identifier: string;
  start: Instant;
  end: Instant;
  /** Quantity types: the unit to report values in, as HealthKit spells it (e.g. "count/min", "dBASPL"). Default: the user's preferred unit. */
  unit?: string;
  sources?: SourceFilter;
  limit?: number;
  order?: 'asc' | 'desc';
}

export interface RawRecord {
  id: string;
  identifier: string;
  start: string;
  end: string;
  /** Quantity samples. */
  value?: number;
  unit?: string;
  /** Category samples: the platform's raw enum value. */
  category?: number;
  source: HealthSource;
  metadata: Record<string, string>;
}

/** A record about to be written: the store assigns `id`; the provider completes `source`. */
export type NewRecord<T extends HealthType = HealthType> = T extends HealthType
  ? Omit<HealthRecordOf<T>, 'id' | 'source'> & { id?: string; source?: Partial<HealthSource> }
  : never;

/** SPEC §9. Every rejection is a HealthError. */
export interface Provider {
  readonly id: string;
  /** Platform whose spec mapping applies; 'mock' when the provider simulates one. */
  readonly platform?: PlatformId | 'mock';
  capabilities(): Capabilities;
  availability(): Promise<Availability>;
  openInstaller?(): Promise<void>;
  requestPermissions(request: PermissionRequest): Promise<PermissionResult>;
  getPermissions(types: HealthType[]): Promise<PermissionResult>;
  read<T extends HealthType>(type: T, query: ReadQuery): Promise<HealthRecordOf<T>[]>;
  aggregate(type: HealthType, query: AggregateQuery): Promise<AggregateResult[]>;
  write(records: NewRecord[]): Promise<HealthRecord[]>;
  delete(selector: DeleteSelector): Promise<void>;
  changes<T extends HealthType>(type: T, options?: ChangesOptions): Promise<ChangeSet<T>>;
  subscribe(types: HealthType[], handler: ChangeHandler): Unsubscribe;

  // ---- optional operations; each is announced by the matching capabilities() flag (SPEC §9.1)

  /** User characteristics that are not records (biological sex, date of birth, …). */
  getProfile?(): Promise<HealthProfile>;
  /** GPS route of an exercise session. Health Connect asks the user per session. */
  readRoute?(sessionId: string): Promise<ExerciseRouteRecord | undefined>;
  /** One record by provider id. */
  readById?<T extends HealthType>(type: T, id: string): Promise<HealthRecordOf<T> | undefined>;
  /** Open the platform health settings (Health Connect settings / the Health app). */
  openSettings?(): Promise<void>;
  /** Revoke every permission this app holds (Health Connect only). */
  revokePermissions?(): Promise<void>;
  /** The user's preferred display unit per type, as a unit symbol (HealthKit only). */
  preferredUnits?(types: HealthType[]): Promise<Partial<Record<HealthType, string>>>;
  /** Whether requesting these permissions would prompt the user; never prompts itself. */
  permissionRequestStatus?(request: PermissionRequest): Promise<PermissionRequestStatus>;
  /** Asks to read native data types by identifier (see RawQuery). */
  requestRawPermissions?(identifiers: string[]): Promise<void>;
  /** Reads a native data type by identifier (see RawQuery). */
  readRaw?(query: RawQuery): Promise<RawRecord[]>;
}
