// One small client for the Elysian API: base URL, auth header, demo sandbox header,
// one automatic token refresh on 401, and readable error messages.
import { API_BASE_URL } from '../config';
import type { SessionUser } from './types';

const SESSION_KEY = 'elysian.session';
const SANDBOX_KEY = 'elysian.sandbox';

export interface Session {
  token: string;
  refreshToken?: string;
  user: SessionUser;
  demo?: { sandboxId: string; expiresInHours: number };
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

const read = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

export const getSession = (): Session | null => read<Session>(SESSION_KEY);

export const setSession = (session: Session | null) => {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
};

// A visitor's private demo workspace id. Anonymous bookings made on the public site and the
// one-click demo login share it, so a reservation made on the website appears at the front desk.
export const getSandboxId = (): string => {
  let id = localStorage.getItem(SANDBOX_KEY);
  if (!id || !/^[a-f0-9]{32}$/.test(id)) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    id = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(SANDBOX_KEY, id);
  }
  return id;
};

export const resetSandboxId = () => localStorage.removeItem(SANDBOX_KEY);

export const SIGNED_OUT_EVENT = 'elysian:signed-out';

let refreshing: Promise<boolean> | null = null;

const refreshSession = (): Promise<boolean> => {
  if (refreshing) return refreshing;
  const session = getSession();
  if (!session?.refreshToken) return Promise.resolve(false);
  refreshing = fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  })
    .then(async res => {
      if (!res.ok) return false;
      const data = await res.json();
      setSession({ ...session, token: data.token, refreshToken: data.refreshToken || session.refreshToken });
      return true;
    })
    .catch(() => false)
    .finally(() => { refreshing = null; });
  return refreshing;
};

const messageFor = (status: number, body: any): string => {
  if (body?.message) return String(body.message);
  if (Array.isArray(body?.errors) && body.errors[0]?.msg) return String(body.errors[0].msg);
  if (status === 401) return 'Please sign in again.';
  if (status === 403) return 'You do not have permission to do that.';
  if (status === 404) return 'Not found.';
  if (status === 429) return 'Too many requests. Please wait a moment and try again.';
  if (status >= 500) return 'The server had a problem. Please try again.';
  return 'Something went wrong.';
};

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

async function request<T>(method: Method, path: string, body?: unknown, retried = false): Promise<T> {
  const session = getSession();
  const headers: Record<string, string> = { Accept: 'application/json', 'X-Demo-Sandbox': getSandboxId() };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (session?.token) headers.Authorization = `Bearer ${session.token}`;

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError('Cannot reach the server. The demo backend may be waking up; please try again in a few seconds.', 0);
  }

  if (res.status === 401 && session?.token && !retried && !path.startsWith('/auth/')) {
    if (await refreshSession()) return request<T>(method, path, body, true);
    setSession(null);
    window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  }

  const isJson = (res.headers.get('content-type') || '').includes('application/json');
  const data = isJson ? await res.json().catch(() => null) : await res.text();
  if (!res.ok) throw new ApiError(messageFor(res.status, data), res.status);
  return data as T;
}

export const api = {
  get: <T,>(path: string) => request<T>('GET', path),
  post: <T,>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  put: <T,>(path: string, body?: unknown) => request<T>('PUT', path, body ?? {}),
  patch: <T,>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  del: <T,>(path: string) => request<T>('DELETE', path),
};

export const qs = (params: Record<string, string | number | undefined | null>) => {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') search.set(k, String(v)); });
  const s = search.toString();
  return s ? `?${s}` : '';
};
