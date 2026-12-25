import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { useApp } from '../state/AppContext';

// Fetch a resource and keep it fresh. Pass null to skip (for example while a dialog is closed).
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(path));
  const latest = useRef(0);

  const load = useCallback(async (silent = false) => {
    if (!path) { setLoading(false); return; }
    const ticket = ++latest.current;
    if (!silent) setLoading(true);
    try {
      const result = await api.get<T>(path);
      if (ticket === latest.current) { setData(result); setError(null); }
    } catch (err) {
      if (ticket === latest.current) setError((err as Error).message);
    } finally {
      if (ticket === latest.current) setLoading(false);
    }
  }, [path]);

  useEffect(() => { load(); }, [load]);

  return { data, error, loading, reload: () => load(true), setData };
}

// Run a write with a busy flag; failures become an error toast, success an optional toast.
// Resolves to the result, or undefined when the action failed.
export function useAction() {
  const { notify } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(async <R,>(key: string, fn: () => Promise<R>, success?: string): Promise<R | undefined> => {
    setBusy(key);
    try {
      const result = await fn();
      if (success) notify(success, 'success');
      return result;
    } catch (err) {
      notify((err as Error).message, 'error');
      return undefined;
    } finally {
      setBusy(null);
    }
  }, [notify]);
  return { busy, run };
}
