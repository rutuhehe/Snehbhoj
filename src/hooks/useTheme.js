import { useCallback, useEffect, useState } from 'react';

// Light / dark theme. The theme is set as <html data-theme="..."> and the colours live in
// styles/variables.css. index.html applies it before first paint (same storage key).
const STORAGE_KEY = 'tiffin-trail-theme';
const THEME_EVENT = 'tiffin-trail-theme-change';
const systemQuery = () => window.matchMedia('(prefers-color-scheme: dark)');

function readSavedPreference() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
  } catch {
    return 'system';
  }
}

export default function useTheme() {
  const [preference, setPreferenceState] = useState(readSavedPreference);
  const [systemTheme, setSystemTheme] = useState(() => (systemQuery().matches ? 'dark' : 'light'));
  const theme = preference === 'system' ? systemTheme : preference;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.themePreference = preference;
  }, [preference, theme]);

  useEffect(() => {
    const query = systemQuery();
    const onSystemChange = (event) => setSystemTheme(event.matches ? 'dark' : 'light');
    const onPreferenceChange = (event) => setPreferenceState(event.detail ?? readSavedPreference());
    const onStorageChange = (event) => {
      if (event.key === STORAGE_KEY) setPreferenceState(readSavedPreference());
    };
    query.addEventListener('change', onSystemChange);
    window.addEventListener(THEME_EVENT, onPreferenceChange);
    window.addEventListener('storage', onStorageChange);
    return () => {
      query.removeEventListener('change', onSystemChange);
      window.removeEventListener(THEME_EVENT, onPreferenceChange);
      window.removeEventListener('storage', onStorageChange);
    };
  }, []);

  const setPreference = useCallback((next) => {
    const value = ['light', 'dark', 'system'].includes(next) ? next : 'system';
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      /* storage unavailable: the choice lasts until the page is closed */
    }
    setPreferenceState(value);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: value }));
  }, []);

  const toggleTheme = useCallback(() => setPreference(theme === 'dark' ? 'light' : 'dark'), [setPreference, theme]);

  return { theme, preference, setPreference, toggleTheme };
}
