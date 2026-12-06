import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Cursor, HealthRecordOf, HealthType } from '@healthspec/schema';
import type { AggregateQuery, AggregateResult, ChangeSet, HealthError, PermissionRequest, PermissionResult, ReadQuery } from '@healthspec/core';
import { defaultStore } from './default-store.js';
import { toHealthError } from './errors.js';
import type { HealthStore } from './store.js';

export interface AsyncState<T> {
  data: T | undefined;
  error: HealthError | undefined;
  loading: boolean;
}

/** Stable identity for query objects (Dates become ISO strings). */
const keyOf = (value: unknown): string => JSON.stringify(value, (_k, v: unknown) => (v instanceof Date ? v.toISOString() : v));

/**
 * Tracks the latest request of a hook. A response is applied only if no newer request started since and the
 * component is still mounted — otherwise a slow earlier query could overwrite the result of a later one.
 */
function useLatestRequest() {
  const generation = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return useCallback(() => {
    const id = ++generation.current;
    return () => mounted.current && id === generation.current;
  }, []);
}

export function useHealthStore(store?: HealthStore): HealthStore {
  return useMemo(() => store ?? defaultStore(), [store]);
}

export function useHealthPermissions(request: PermissionRequest, options: { store?: HealthStore; auto?: boolean } = {}) {
  const store = useHealthStore(options.store);
  const [state, setState] = useState<AsyncState<PermissionResult>>({ data: undefined, error: undefined, loading: false });
  const latest = useRef(request);
  latest.current = request;
  const key = keyOf(request);
  const begin = useLatestRequest();
  const run = useCallback(async (): Promise<PermissionResult> => {
    const current = begin();
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await store.requestPermissions(latest.current);
      if (current()) setState({ data, error: undefined, loading: false });
      return data;
    } catch (e) {
      const error = toHealthError(e);
      if (current()) setState({ data: undefined, error, loading: false });
      throw error;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the request object
  }, [store, key]);
  useEffect(() => {
    if (options.auto) run().catch(() => undefined);
  }, [run, options.auto]);
  return { ...state, request: run };
}

export function useHealthQuery<T extends HealthType>(type: T, query: ReadQuery | null, options: { store?: HealthStore; live?: boolean } = {}) {
  const store = useHealthStore(options.store);
  const [state, setState] = useState<AsyncState<HealthRecordOf<T>[]>>({ data: undefined, error: undefined, loading: query !== null });
  const latest = useRef(query);
  latest.current = query;
  const key = keyOf(query);
  const begin = useLatestRequest();
  const refetch = useCallback(async () => {
    const q = latest.current;
    const current = begin();
    if (!q) {
      setState({ data: undefined, error: undefined, loading: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await store.read(type, q);
      if (current()) setState({ data, error: undefined, loading: false });
    } catch (e) {
      if (current()) setState({ data: undefined, error: toHealthError(e), loading: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the query object
  }, [store, type, key]);
  useEffect(() => {
    void refetch();
    return () => { begin(); };
  }, [refetch, begin]);
  useEffect(() => {
    if (!options.live || !latest.current) return undefined;
    try {
      return store.subscribe([type], () => void refetch());
    } catch {
      return undefined;
    }
  }, [store, type, options.live, refetch]);
  return { ...state, refetch };
}

export function useHealthAggregate(type: HealthType, query: AggregateQuery | null, options: { store?: HealthStore; live?: boolean } = {}) {
  const store = useHealthStore(options.store);
  const [state, setState] = useState<AsyncState<AggregateResult[]>>({ data: undefined, error: undefined, loading: query !== null });
  const latest = useRef(query);
  latest.current = query;
  const key = keyOf(query);
  const begin = useLatestRequest();
  const refetch = useCallback(async () => {
    const q = latest.current;
    const current = begin();
    if (!q) {
      setState({ data: undefined, error: undefined, loading: false });
      return;
    }
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await store.aggregate(type, q);
      if (current()) setState({ data, error: undefined, loading: false });
    } catch (e) {
      if (current()) setState({ data: undefined, error: toHealthError(e), loading: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` stands in for the query object
  }, [store, type, key]);
  useEffect(() => {
    void refetch();
    return () => { begin(); };
  }, [refetch, begin]);
  useEffect(() => {
    if (!options.live || !latest.current) return undefined;
    try {
      return store.subscribe([type], () => void refetch());
    } catch {
      return undefined;
    }
  }, [store, type, options.live, refetch]);
  return { ...state, refetch };
}

/** Incremental sync helper: keeps the cursor, exposes `sync()`, and resyncs transparently when the cursor expires. */
export function useHealthChanges<T extends HealthType>(type: T, options: { store?: HealthStore; cursor?: Cursor; live?: boolean } = {}) {
  const store = useHealthStore(options.store);
  // A cursor and its queue belong to one store/type/initial cursor. Old requests may finish for their callers,
  // but must never advance a new context's cursor or replace its state.
  const session = useMemo(() => ({ cursor: options.cursor, inFlight: undefined as Promise<ChangeSet<T>> | undefined }), [store, type, options.cursor]);
  const active = useRef(session);
  active.current = session;
  type SyncState = AsyncState<ChangeSet<T>> & { resynced: boolean; cursor: Cursor | undefined };
  const initial: SyncState = { data: undefined, error: undefined, loading: false, resynced: false, cursor: options.cursor };
  const [result, setResult] = useState({ session, state: initial });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  /** Syncs run one at a time: two overlapping calls with one cursor would deliver the same changes twice. */
  const sync = useCallback((): Promise<ChangeSet<T>> => {
    const current = () => mounted.current && active.current === session;
    const run = async (): Promise<ChangeSet<T>> => {
      if (current()) setResult((previous) => ({ session, state: { ...(previous.session === session ? previous.state : initial), loading: true } }));
      try {
        const { changes, resynced } = await store.sync(type, session.cursor);
        session.cursor = changes.cursor;
        if (current()) setResult({ session, state: { data: changes, error: undefined, loading: false, resynced, cursor: changes.cursor } });
        return changes;
      } catch (e) {
        const error = toHealthError(e);
        if (current()) setResult((previous) => ({ session, state: { ...(previous.session === session ? previous.state : initial), error, loading: false } }));
        throw error;
      }
    };
    const next = (session.inFlight ?? Promise.resolve()).catch(() => undefined).then(run);
    session.inFlight = next;
    return next;
  }, [store, type, session]);
  useEffect(() => {
    if (!options.live) return undefined;
    try {
      return store.subscribe([type], () => sync().catch(() => undefined));
    } catch {
      return undefined;
    }
  }, [store, type, options.live, sync]);
  return { ...(result.session === session ? result.state : initial), sync };
}
