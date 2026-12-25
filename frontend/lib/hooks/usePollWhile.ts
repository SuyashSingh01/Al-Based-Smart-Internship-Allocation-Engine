'use client';

import { useEffect } from 'react';
import { POLL_INTERVAL_MS } from '../constants';

interface Pollable {
  startPolling(intervalMs: number): void;
  stopPolling(): void;
}

/** Poll a query only while `active` is true, e.g. while a background job is running. */
export function usePollWhile(query: Pollable, active: boolean, intervalMs = POLL_INTERVAL_MS): void {
  const { startPolling, stopPolling } = query;

  useEffect(() => {
    if (!active) return;
    startPolling(intervalMs);
    return () => stopPolling();
  }, [active, intervalMs, startPolling, stopPolling]);
}
