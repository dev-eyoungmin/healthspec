import type { HealthType } from '@healthspec/schema';
import { isHealthError } from './errors.js';
import type { HealthStore } from './store.js';
import type { ChangeSet } from './types.js';

/**
 * Incremental sync: the loop every app that mirrors health data writes, with the parts that are easy to get
 * wrong already decided.
 *
 * A cursor is only stored after the batch it describes has been handled, so a crash repeats a batch rather than
 * losing one — deliveries are at least once, and handlers must be idempotent (record ids make that easy). An
 * expired cursor (Health Connect tokens last 30 days) resyncs from scratch and says so, so a mirror can be
 * rebuilt rather than silently diverge.
 */

/** The slice of AsyncStorage / expo-sqlite / localStorage this needs. */
export interface CursorStorage {
  getItem(key: string): Promise<string | null> | string | null;
  setItem(key: string, value: string): Promise<void> | void;
  removeItem?(key: string): Promise<void> | void;
}

export interface SyncBatch<T extends HealthType = HealthType> {
  type: T;
  upserts: ChangeSet<T>['upserts'];
  deletes: string[];
  /**
   * The first batch of a full snapshot (there was no cursor, or it expired): clear what you hold for this type
   * before applying it. A paged snapshot continues in later batches with `resynced: false`.
   */
  resynced: boolean;
  /** More changes were waiting when this batch was cut by `limit`. */
  hasMore: boolean;
}

export interface SyncOptions {
  store: HealthStore;
  /** Types to sync. Types this provider does not support are skipped, not an error. */
  types: readonly HealthType[];
  storage: CursorStorage;
  /** Storage key prefix. Default `healthspec.cursor.`; include a user id when several accounts share a device. */
  keyPrefix?: string;
  /**
   * Bounds each `changes` call (SPEC §8.1): providers that page stop near this many changes and the loop continues
   * with the next batch. Without it each type arrives as one batch, however large.
   */
  limit?: number;
  /**
   * Stops a type after this many batches even if more is waiting; its cursor is saved, and the next run carries
   * on (`report.incomplete`). Use it with `limit` to fit a short background window. Default: no cap.
   */
  maxBatches?: number;
  /** Handles one batch. Throwing keeps the cursor where it was, so the batch arrives again. */
  onBatch: (batch: SyncBatch) => Promise<void> | void;
}

export interface SyncReport {
  batches: SyncBatch[];
  /** Types that failed; their cursors were not advanced, so the next run tries again. */
  failures: Array<{ type: HealthType; error: unknown }>;
  skipped: HealthType[];
  /** Types stopped by `maxBatches` with changes still waiting; the next run continues from their saved cursor. */
  incomplete: HealthType[];
}

/**
 * Syncs each type once and reports what happened. Call it on launch, when the app comes back to the foreground,
 * from a `subscribe` handler, or from a background task.
 */
export async function syncTypes(options: SyncOptions): Promise<SyncReport> {
  const { store, storage, onBatch } = options;
  const prefix = options.keyPrefix ?? 'healthspec.cursor.';
  const supported = new Set(store.capabilities().changes ? store.supportedTypes(options.types) : []);
  const report: SyncReport = { batches: [], failures: [], skipped: options.types.filter((t) => !supported.has(t)), incomplete: [] };
  const maxBatches = options.maxBatches ?? Infinity;
  if (!(maxBatches >= 1)) throw new RangeError('maxBatches must be at least 1');

  for (const type of options.types) {
    if (!supported.has(type)) continue;
    const key = prefix + type;
    try {
      for (let n = 1; ; n++) {
        // An empty string means "no cursor" for storages that cannot remove a key.
        const stored = (await storage.getItem(key)) || undefined;
        const { changes, resynced } = await store.sync(type, stored, options.limit !== undefined ? { limit: options.limit } : {});
        const batch: SyncBatch = { type, upserts: changes.upserts, deletes: changes.deletes, resynced: resynced || stored === undefined, hasMore: changes.hasMore };
        await onBatch(batch);
        // Only now: if the handler threw, this type starts from the same cursor next time.
        await storage.setItem(key, changes.cursor);
        report.batches.push(batch);
        if (!changes.hasMore) break;
        if (n >= maxBatches) {
          report.incomplete.push(type);
          break;
        }
      }
    } catch (error) {
      report.failures.push({ type, error });
    }
  }
  return report;
}

/** Forget the stored cursors, so the next sync starts from a full snapshot. */
export async function resetCursors(options: Pick<SyncOptions, 'storage' | 'types' | 'keyPrefix'>): Promise<void> {
  const prefix = options.keyPrefix ?? 'healthspec.cursor.';
  for (const type of options.types) {
    const key = prefix + type;
    if (options.storage.removeItem) await options.storage.removeItem(key);
    else await options.storage.setItem(key, '');
  }
}

/** True when an error means the cursor could not be resumed. `syncTypes` handles it; direct callers may not. */
export const isCursorExpired = (error: unknown): boolean => isHealthError(error) && error.code === 'CURSOR_EXPIRED';
