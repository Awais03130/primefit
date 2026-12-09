import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, deviceStore, setUnauthorizedHandler, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function homeFor(role) {
  if (role === 'owner') return '/owner';
  if (role === 'coach') return '/staff';
  return '/app';
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const logout = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => logout());
    const token = tokenStore.get();
    if (!token) {
      setReady(true);
      return;
    }
    api
      .get('/auth/me')
      .then((r) => setUser(r.data.user))
      .catch(() => tokenStore.set(null))
      .finally(() => setReady(true));
  }, [logout]);

  /** Save a session the server just issued (and this browser's trust token, if any). */
  const startSession = useCallback((data) => {
    tokenStore.set(data.token);
    if (data.deviceToken) deviceStore.set(data.deviceToken);
    setUser(data.user);
    return data.user;
  }, []);

  /**
   * Returns { user } when signed in, or { needsCode, kind, email, challenge, retryIn }
   * when the server emailed a code first (new browser, or email not confirmed yet).
   */
  const login = useCallback(
    async (email, password) => {
      const r = await api.post('/auth/login', { email, password, deviceToken: deviceStore.get() || undefined });
      if (r.data.needsCode) return r.data;
      return { user: startSession(r.data) };
    },
    [startSession],
  );

  /** Creates the account and emails a code. Returns { needsCode, kind, email, challenge, retryIn }. */
  const register = useCallback(async (payload) => (await api.post('/auth/register', payload)).data, []);

  const verifyCode = useCallback(
    async (challenge, code) => startSession((await api.post('/auth/verify-code', { challenge, code })).data),
    [startSession],
  );

  const resendCode = useCallback(async (challenge) => (await api.post('/auth/resend-code', { challenge })).data.retryIn, []);

  const value = useMemo(
    () => ({ user, ready, login, register, verifyCode, resendCode, startSession, logout, setUser }),
    [user, ready, login, register, verifyCode, resendCode, startSession, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
