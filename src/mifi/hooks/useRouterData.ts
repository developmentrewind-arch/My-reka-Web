import { useCallback, useEffect, useRef, useState } from 'react';

import { errorMessage } from '@mifi/lib/format';

interface Options {
  intervalMs?: number;
}

export interface RouterData<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  refreshing: boolean;
  refresh: () => void;
  reload: () => Promise<void>;
}

/**
 * Loads data from the router on mount and optionally polls while the browser tab is visible.
 * Overlapping fetches are skipped so a slow router never gets a backlog of requests.
 */
export function useRouterData<T>(fetcher: () => Promise<T>, options: Options = {}): RouterData<T> {
  const { intervalMs } = options;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetcherRef = useRef(fetcher);
  const inFlight = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async (pull: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (pull) setRefreshing(true);
    try {
      const next = await fetcherRef.current();
      if (mounted.current) {
        setData(next);
        setError(null);
      }
    } catch (err) {
      if (mounted.current) setError(errorMessage(err));
    } finally {
      inFlight.current = false;
      if (mounted.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    void load(false);
    if (!intervalMs) return undefined;
    const id = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void load(false);
      }
    }, intervalMs);
    return () => clearInterval(id);
  }, [load, intervalMs]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);
  const reload = useCallback(() => load(false), [load]);

  return { data, error, loading, refreshing, refresh, reload };
}
