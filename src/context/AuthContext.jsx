import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authService from '../services/authService';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | anonymous | authenticated | error
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshUser = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setIsLoading(true);
    setError(null);
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      setStatus(currentUser ? 'authenticated' : 'anonymous');
      return currentUser;
    } catch (reason) {
      setError(reason);
      setStatus('error');
      throw reason;
    } finally {
      if (!silent) setIsLoading(false);
    }
  }, []);

  // A role change in public.profiles does not emit a Supabase Auth event.
  // Re-read the database profile when the user returns to this tab so an
  // already-open session does not keep rendering with an old role.
  useEffect(() => {
    let active = true;
    let refreshing = false;
    let lastRefreshAt = Date.now();
    const handleFocus = () => {
      if (!active || refreshing || Date.now() - lastRefreshAt < 3000) return;
      refreshing = true;
      lastRefreshAt = Date.now();
      refreshUser({ silent: true }).catch(() => {}).finally(() => { refreshing = false; });
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      active = false;
      window.removeEventListener('focus', handleFocus);
    };
  }, [refreshUser]);

  useEffect(() => {
    let active = true;
    let unsubscribe = () => {};
    try {
      unsubscribe = authService.onAuthStateChange((authUser) => {
        if (!authUser) {
          if (active) {
            setUser(null);
            setStatus('anonymous');
            setError(null);
            setIsLoading(false);
          }
          return;
        }
        // Supabase recommends keeping database calls out of its auth event callback.
        setTimeout(() => {
          if (!active) return;
          authService.getCurrentUser()
            .then((currentUser) => {
              if (!active) return;
              setUser(currentUser);
              setStatus(currentUser ? 'authenticated' : 'anonymous');
              setError(null);
              setIsLoading(false);
            })
            .catch((reason) => {
              if (!active) return;
              setError(reason);
              setStatus('error');
              setIsLoading(false);
            });
        }, 0);
      });
    } catch (reason) {
      setError(reason);
      setStatus('error');
    }
    authService.getCurrentUser()
      .then((currentUser) => {
        if (!active) return;
        setUser(currentUser);
        setStatus(currentUser ? 'authenticated' : 'anonymous');
        setError(null);
      })
      .catch((reason) => {
        if (!active) return;
        setUser(null);
        setStatus('error');
        setError(reason);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; unsubscribe(); };
  }, []);

  const login = useCallback(async (credentials) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await authService.login(credentials);
      const nextUser = result?.user ?? null;
      setUser(nextUser);
      setStatus(nextUser ? 'authenticated' : 'anonymous');
      return result;
    } catch (reason) {
      setError(reason);
      setStatus(user ? 'authenticated' : 'anonymous');
      throw reason;
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  const register = useCallback(async (details) => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await authService.register(details);
      if (result?.authenticated === true && result.user) {
        setUser(result.user);
        setStatus('authenticated');
      }
      return result;
    } catch (reason) {
      setError(reason);
      throw reason;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      await authService.logout();
      setUser(null);
      setStatus('anonymous');
    } catch (reason) {
      setError(reason);
      throw reason;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);
  const roles = Array.isArray(user?.roles) ? user.roles : [];
  const value = useMemo(() => ({
    user,
    roles,
    status,
    isAuthenticated: Boolean(user),
    isLoading,
    error,
    clearError,
    login,
    register,
    logout,
    refreshUser,
  }), [user, roles, status, isLoading, error, clearError, login, register, logout, refreshUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
