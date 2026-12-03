export const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() || '';
export const GOOGLE_MAPS_MAP_ID = import.meta.env.VITE_GOOGLE_MAPS_MAP_ID?.trim() || 'DEMO_MAP_ID';
export const GOOGLE_MAPS_CONFIGURED = Boolean(GOOGLE_MAPS_API_KEY);

const MAP_SCRIPT_ID = 'google-maps-javascript-api';
let mapsApiPromise;

export function loadMapsApi(language = 'en') {
  if (window.google?.maps?.importLibrary) return Promise.resolve();
  if (mapsApiPromise) return mapsApiPromise;
  if (!GOOGLE_MAPS_API_KEY) return Promise.reject(new Error('VITE_GOOGLE_MAPS_API_KEY is not configured.'));

  const pending = new Promise((resolve, reject) => {
    const existing = document.getElementById(MAP_SCRIPT_ID);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.google?.maps?.importLibrary) resolve();
        else reject(new Error('Google Maps loaded without its importLibrary API.'));
      }, { once: true });
      existing.addEventListener('error', () => reject(new Error('The Google Maps JavaScript API could not be loaded.')), { once: true });
      return;
    }

    const script = document.createElement('script');
    script.id = MAP_SCRIPT_ID;
    const mapLanguage = language === 'hi' ? 'hi' : 'en';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&v=weekly&language=${mapLanguage}&region=IN&libraries=marker,places,routes`;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => {
      if (window.google?.maps?.importLibrary) resolve();
      else reject(new Error('Google Maps loaded without its importLibrary API.'));
    }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('The Google Maps JavaScript API could not be loaded.'));
    }, { once: true });
    document.head.appendChild(script);
  });

  mapsApiPromise = pending.catch((error) => {
    mapsApiPromise = undefined;
    throw error;
  });
  return mapsApiPromise;
}
