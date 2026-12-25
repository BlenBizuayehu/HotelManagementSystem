// Session and notifications. Data itself is loaded by each page from the API (see lib/useApi),
// so every screen shows fresh figures after any change instead of a snapshot taken at start-up.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getSandboxId, getSession, resetSandboxId, setSession, SIGNED_OUT_EVENT, type Session } from '../lib/api';
import type { Role, SessionUser } from '../lib/types';

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

interface AppState {
  user: SessionUser | null;
  demo: Session['demo'] | null;
  login: (username: string, password: string) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => Promise<void>;
  startFreshDemo: () => Promise<void>;
  can: (...roles: Role[]) => boolean;
  toasts: Toast[];
  notify: (message: string, type?: Toast['type']) => void;
  dismiss: (id: number) => void;
}

const AppContext = createContext<AppState | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSessionState] = useState<Session | null>(getSession);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const dismiss = useCallback((id: number) => setToasts(list => list.filter(t => t.id !== id)), []);
  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.random();
    setToasts(list => [...list.slice(-3), { id, message, type }]);
    window.setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), type === 'error' ? 7000 : 4500);
  }, []);

  const save = (next: Session | null) => { setSession(next); setSessionState(next); };

  useEffect(() => {
    const onSignedOut = () => { setSessionState(null); notify('Your session ended. Please sign in again.', 'info'); };
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    return () => window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
  }, [notify]);

  const login = useCallback(async (username: string, password: string) => {
    const data = await api.post<Session>('/auth/login', { username, password, sandboxId: getSandboxId() });
    save({ token: data.token, refreshToken: data.refreshToken, user: data.user, demo: data.demo });
  }, []);

  const demoLogin = useCallback(async () => {
    const data = await api.post<Session>('/auth/demo', { sandboxId: getSandboxId() });
    save({ token: data.token, refreshToken: data.refreshToken, user: data.user, demo: data.demo });
  }, []);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* signing out locally is enough */ }
    save(null);
  }, []);

  // A new, empty workspace with fresh starter bookings: the previous one simply expires.
  const startFreshDemo = useCallback(async () => {
    resetSandboxId();
    const data = await api.post<Session>('/auth/demo', { sandboxId: getSandboxId() });
    save({ token: data.token, refreshToken: data.refreshToken, user: data.user, demo: data.demo });
  }, []);

  const value = useMemo<AppState>(() => ({
    user: session?.user ?? null,
    demo: session?.demo ?? null,
    login,
    demoLogin,
    logout,
    startFreshDemo,
    can: (...roles: Role[]) => Boolean(session?.user && roles.includes(session.user.role)),
    toasts,
    notify,
    dismiss,
  }), [session, login, demoLogin, logout, startFreshDemo, toasts, notify, dismiss]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export const useApp = (): AppState => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
};
