import { TYPE_MAPPINGS, type AggregateFn, type HealthRecord, type HealthType } from '@healthspec/schema';
import { invalidArgument, notSupported } from './errors.js';
import { assertRange, bucketRanges, defaultZone, toIso } from './time.js';
import type { AggregateQuery, AggregateResult } from './types.js';

/** The value field aggregated by default: the type's first numeric field in schema order. */
export function primaryField(type: HealthType): string | undefined {
  return Object.keys(TYPE_MAPPINGS[type].fieldUnits)[0];
}

export function assertAggregateSupported(type: HealthType, fn: AggregateFn): void {
  if (!TYPE_MAPPINGS[type].aggregate.includes(fn)) throw notSupported(`"${type}" does not support aggregate "${fn}"`);
}

const NUMERIC_FNS: ReadonlySet<AggregateFn> = new Set(['sum', 'avg', 'min', 'max']);

/**
 * Reference aggregation over already-fetched records (SPEC §6). Used by MockProvider and the conformance suite.
 * Buckets are aligned (§6.2), but a bucket's value covers only its part inside [start, end): a record counts in
 * the bucket containing its `start`, and only when that start is inside the range. No cross-source
 * de-duplication is performed — callers pass one source's records or accept the over-count documented in §6.3.
 */
export function aggregateRecords(type: HealthType, records: readonly HealthRecord[], query: AggregateQuery): AggregateResult[] {
  assertAggregateSupported(type, query.fn);
  const { startMs, endMs } = assertRange(query.start, query.end);
  const zone = query.zone ?? defaultZone();
  const field = query.field ?? primaryField(type);
  if (NUMERIC_FNS.has(query.fn)) {
    if (!field) throw notSupported(`"${type}" has no numeric field to aggregate`);
    if (!(field in TYPE_MAPPINGS[type].fieldUnits)) throw invalidArgument(`"${field}" is not a numeric field of "${type}"`);
  }

  const ranges = query.bucket ? bucketRanges(startMs, endMs, query.bucket, zone) : [{ start: startMs, end: endMs }];
  const totals = ranges.map(() => ({ count: 0, numericCount: 0, sum: 0, min: Infinity, max: -Infinity }));
  for (const record of records) {
    if (record.type !== type) continue;
    const start = Date.parse(record.start);
    if (!(start >= startMs && start < endMs)) continue;
    const end = Date.parse(record.end);
    if (end !== start && !(end > startMs)) continue;

    // Aligned ranges are contiguous, so the first bucket ending after start owns the record.
    let low = 0;
    let high = ranges.length - 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (start < ranges[middle]!.end) high = middle;
      else low = middle + 1;
    }
    const total = totals[low]!;
    total.count += 1;
    if (query.fn === 'duration') total.sum += end - start;
    if (NUMERIC_FNS.has(query.fn)) {
      const value = (record.value as Record<string, unknown>)[field as string];
      if (typeof value !== 'number') continue;
      total.numericCount += 1;
      total.sum += value;
      total.min = Math.min(total.min, value);
      total.max = Math.max(total.max, value);
    }
  }

  return ranges.map((range, index) => {
    const { count, numericCount, sum, min, max } = totals[index]!;
    let value: number | null = null;
    if (count > 0) {
      switch (query.fn) {
        case 'count': value = count; break;
        case 'duration': value = sum / 1000; break;
        case 'sum': if (numericCount) value = sum; break;
        case 'avg': if (numericCount) value = sum / numericCount; break;
        case 'min': if (numericCount) value = min; break;
        case 'max': if (numericCount) value = max; break;
      }
    }
    return { start: toIso(range.start), end: toIso(range.end), value, count };
  });
}
