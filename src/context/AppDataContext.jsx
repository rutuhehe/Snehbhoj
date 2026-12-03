import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getLocations, getEdges } from '../services/locationService';
import { getTiffins } from '../services/tiffinService';
import { getCollectors } from '../services/collectorService';
import { getLatestResult } from '../services/optimizationService';
import { useAuth } from './AuthContext';

// Holds the shared lists that several pages need. Pages call a service to change data,
// then call refresh('locations', ...) to re-read it. Nothing here knows about mock vs API.

const AppDataContext = createContext(null);

const loaders = {
  locations: getLocations,
  edges: getEdges,
  tiffins: getTiffins,
  collectors: getCollectors,
};

export function AppDataProvider({ children }) {
  const { user, roles, isLoading: authLoading } = useAuth();
  const roleKey = user?.roles?.join('|') ?? '';
  const collectorOnly = roles.includes('COLLECTOR');
  const [data, setData] = useState({ locations: [], edges: [], tiffins: [], collectors: [], latestResult: null });
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [latestResultError, setLatestResultError] = useState('');

  const refresh = useCallback(async (...keys) => {
    const wanted = keys.length ? keys : [...Object.keys(loaders), 'latestResult'];
    const entries = await Promise.all(wanted.map(async (key) => {
      if (key === 'latestResult') {
        try {
          const result = await getLatestResult({ collectorOnly });
          setLatestResultError('');
          return [key, result];
        } catch (error) {
          setLatestResultError(error instanceof Error ? error.message : String(error));
          return [key, null];
        }
      }
      return [key, await loaders[key]()];
    }));
    setData((current) => ({ ...current, ...Object.fromEntries(entries) }));
  }, [collectorOnly]);

  const initialLoad = useCallback(async () => {
    setStatus('loading');
    setLoadError('');
    try {
      await refresh();
      setStatus('ready');
    } catch (error) {
      setLoadError(error.message);
      setStatus('error');
    }
  }, [refresh]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setData({ locations: [], edges: [], tiffins: [], collectors: [], latestResult: null });
      setStatus('ready');
      setLoadError('');
      setLatestResultError('');
      return;
    }
    setData({ locations: [], edges: [], tiffins: [], collectors: [], latestResult: null });
    initialLoad();
  }, [authLoading, user?.id, roleKey, initialLoad]);

  const setLatestResult = useCallback((result) => {
    setData((current) => ({ ...current, latestResult: result }));
    setLatestResultError('');
  }, []);

  const value = useMemo(
    () => ({ ...data, status, loadError, latestResultError, refresh, retryLoad: initialLoad, setLatestResult }),
    [data, status, loadError, latestResultError, refresh, initialLoad, setLatestResult],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const context = useContext(AppDataContext);
  if (!context) throw new Error('useAppData must be used inside <AppDataProvider>');
  return context;
}
