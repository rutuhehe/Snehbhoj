import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import useTheme from '../../hooks/useTheme';
import { collectorColor } from '../../utils/collectors';
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID, loadMapsApi } from '../../utils/googleMaps';

const MUMBAI = { lat: 19.076, lng: 72.8777 };

function mapType(type) {
  if (type === 'HOME') return 'pickup';
  if (type === 'OFFICE') return 'delivery';
  return 'sorting';
}

function markerContent(type, label = '') {
  const marker = document.createElement('span');
  marker.className = `maps-marker maps-marker--${type}`;
  const icon = document.createElement('span');
  icon.textContent = type === 'pickup' ? 'P' : type === 'delivery' ? 'D' : 'S';
  marker.append(icon);
  if (label) {
    const badge = document.createElement('small');
    badge.className = 'google-network-map__stop-badge';
    badge.textContent = label;
    marker.append(badge);
  }
  return marker;
}

function getStops(route) {
  return [...(route?.stops ?? [])].sort((a, b) => Number(a.stop_order) - Number(b.stop_order));
}

export default function GoogleNetworkMap({
  locations = [],
  edges = [],
  route = null,
  onMapPick,
  selectedLocationId = null,
  onSelectLocation,
  height = 420,
  showSearch = true,
  className = '',
}) {
  const { language, t } = useLanguage();
  const { theme } = useTheme();
  const searchId = useId();
  const hostRef = useRef(null);
  const mapRef = useRef(null);
  const librariesRef = useRef(null);
  const pickHandlerRef = useRef(onMapPick);
  const selectHandlerRef = useRef(onSelectLocation);
  const sessionTokenRef = useRef(null);
  const [status, setStatus] = useState(GOOGLE_MAPS_API_KEY ? 'loading' : 'missing-key');
  const [error, setError] = useState('');
  const [searchText, setSearchText] = useState('');
  const [hasSelectedPlace, setHasSelectedPlace] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [searching, setSearching] = useState(false);

  const positions = useMemo(() => new Map(
    locations
      .filter((location) => location.latitude != null && location.longitude != null
        && Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude)))
      .map((location) => [Number(location.id), {
        lat: Number(location.latitude),
        lng: Number(location.longitude),
      }]),
  ), [locations]);
  const pathIds = useMemo(() => {
    if (route?.path_location_ids?.length) return route.path_location_ids.map(Number);
    return getStops(route).map((stop) => Number(stop.location_id));
  }, [route]);

  useEffect(() => {
    pickHandlerRef.current = onMapPick;
    selectHandlerRef.current = onSelectLocation;
  }, [onMapPick, onSelectLocation]);

  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) {
      setStatus('missing-key');
      return undefined;
    }
    let active = true;
    let mapClickListener;
    let authFailed = false;
    const previousAuthFailure = window.gm_authFailure;
    const handleAuthFailure = () => {
      if (typeof previousAuthFailure === 'function') previousAuthFailure();
      if (active) {
        authFailed = true;
        setError(t('maps.error.auth'));
        setStatus('error');
      }
    };
    window.gm_authFailure = handleAuthFailure;
    setStatus('loading');
    setError('');
    loadMapsApi(language)
      .then(async () => {
        const [maps, markers, places] = await Promise.all([
          window.google.maps.importLibrary('maps'),
          window.google.maps.importLibrary('marker'),
          window.google.maps.importLibrary('places'),
        ]);
        if (!active || authFailed || !hostRef.current) return;
        hostRef.current.replaceChildren();
        const map = new maps.Map(hostRef.current, {
          center: MUMBAI,
          zoom: 11,
          mapId: GOOGLE_MAPS_MAP_ID,
          colorScheme: theme === 'dark' ? 'DARK' : 'LIGHT',
          mapTypeControl: false,
          streetViewControl: false,
          clickableIcons: false,
        });
        mapClickListener = map.addListener('click', (event) => {
          const point = event.latLng?.toJSON();
          if (point) pickHandlerRef.current?.({ latitude: point.lat, longitude: point.lng });
        });
        mapRef.current = map;
        librariesRef.current = { maps, markers, places };
        setStatus('ready');
      })
      .catch((loadError) => {
        if (!active) return;
        console.error('Google Network Map initialization failed:', loadError);
        setError(loadError.message || 'Google Maps could not be loaded.');
        setStatus('error');
      });
    return () => {
      active = false;
      mapClickListener?.remove();
      mapRef.current = null;
      librariesRef.current = null;
      if (window.gm_authFailure === handleAuthFailure) window.gm_authFailure = previousAuthFailure;
    };
  }, [language, t, theme]);

  useEffect(() => {
    if (status !== 'ready' || !mapRef.current || !librariesRef.current) return undefined;
    const map = mapRef.current;
    const { markers, maps } = librariesRef.current;
    const infoWindow = new maps.InfoWindow();
    const stopLabels = new Map();
    getStops(route).forEach((stop, index) => {
      const locationId = Number(stop.location_id);
      let label = '';
      if (stop.action === 'START') label = 'S';
      else if (stop.action === 'PICKUP') label = `P${index}`;
      else if (stop.action === 'DROP') label = `D${index}`;
      else if (stop.action === 'VIA') label = 'T';
      if (label) stopLabels.set(locationId, [...(stopLabels.get(locationId) ?? []), label]);
    });

    const renderedMarkers = locations
      .filter((location) => positions.has(Number(location.id)))
      .map((location) => {
        const position = positions.get(Number(location.id));
        const type = mapType(location.type);
        const marker = new markers.AdvancedMarkerElement({
          map,
          position,
          title: location.name,
          gmpClickable: true,
          content: markerContent(type, stopLabels.get(Number(location.id))?.join('/') ?? ''),
        });
        marker.addEventListener('gmp-click', () => {
          selectHandlerRef.current?.(location.id);
          const content = document.createElement('div');
          const title = document.createElement('strong');
          title.textContent = location.name;
          content.append(title);
          if (location.address) {
            const address = document.createElement('p');
            address.textContent = location.address;
            content.append(address);
          }
          infoWindow.setContent(content);
          infoWindow.open({ map, anchor: marker });
        });
        return marker;
      });

    const renderedEdges = edges.flatMap((edge) => {
      const from = positions.get(Number(edge.from_id));
      const to = positions.get(Number(edge.to_id));
      if (!from || !to) return [];
      return [new maps.Polyline({
        map,
        path: [from, to],
        geodesic: true,
        strokeColor: edge.blocked ? '#B42318' : (theme === 'dark' ? '#D99595' : '#234e50'),
        strokeOpacity: edge.blocked ? 0.6 : 0.75,
        strokeWeight: edge.blocked ? 2 : 3,
        icons: edge.blocked ? [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 1 }, offset: '0', repeat: '10px' }] : undefined,
      })];
    });

    const routePoints = pathIds.map((id) => positions.get(id)).filter(Boolean);
    const routeLine = routePoints.length > 1
      ? new maps.Polyline({
          map,
          path: routePoints,
          geodesic: true,
          strokeColor: collectorColor(route?.collector_id ?? 1),
          strokeOpacity: 0.95,
          strokeWeight: 6,
        })
      : null;

    const fitPoints = routePoints.length ? routePoints : [...positions.values()];
    if (fitPoints.length === 1) {
      map.setCenter(fitPoints[0]);
      map.setZoom(14);
    } else if (fitPoints.length > 1) {
      const bounds = new maps.LatLngBounds();
      fitPoints.forEach((point) => bounds.extend(point));
      map.fitBounds(bounds, 48);
    }
    if (selectedLocationId != null) {
      const selectedPosition = positions.get(Number(selectedLocationId));
      if (selectedPosition) map.panTo(selectedPosition);
    }

    return () => {
      renderedMarkers.forEach((marker) => { marker.map = null; });
      renderedEdges.forEach((line) => line.setMap(null));
      routeLine?.setMap(null);
      infoWindow.close();
    };
  }, [edges, locations, pathIds, positions, route?.collector_id, route, selectedLocationId, status, theme]);

  useEffect(() => {
    if (status !== 'ready' || !librariesRef.current || searchText.trim().length < 3 || hasSelectedPlace) {
      setSuggestions([]);
      setSearching(false);
      return undefined;
    }
    let active = true;
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const places = librariesRef.current.places;
        if (!sessionTokenRef.current) sessionTokenRef.current = new places.AutocompleteSessionToken();
        const result = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: searchText.trim(),
          includedRegionCodes: ['in'],
          locationBias: { circle: { center: MUMBAI, radius: 30000 } },
          sessionToken: sessionTokenRef.current,
        });
        if (active) {
          setSuggestions((result.suggestions ?? []).filter((item) => item.placePrediction).slice(0, 5));
          setSearching(false);
        }
      } catch (searchError) {
        if (active) {
          console.error('Google Places search failed:', searchError);
          setError(searchError.message || 'Place search could not be completed.');
          setSuggestions([]);
          setSearching(false);
        }
      }
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hasSelectedPlace, searchText, status]);

  const chooseSuggestion = async (suggestion) => {
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      if (!place.location || !mapRef.current || !librariesRef.current) {
        throw new Error('The selected place has no geographic coordinates.');
      }
      const location = place.location.toJSON();
      const name = typeof place.displayName === 'string' ? place.displayName : place.displayName?.text;
      mapRef.current.setCenter(location);
      mapRef.current.setZoom(15);
      onMapPick?.({
        latitude: location.lat,
        longitude: location.lng,
        name: name || suggestion.placePrediction.text.toString(),
        address: place.formattedAddress || suggestion.placePrediction.text.toString(),
      });
      setSearchText(name || suggestion.placePrediction.text.toString());
      setHasSelectedPlace(true);
      setSuggestions([]);
      sessionTokenRef.current = null;
    } catch (searchError) {
      console.error('Google Place selection failed:', searchError);
      setError(searchError.message || 'Place details could not be loaded.');
    }
  };

  return (
    <div className={`google-network-map ${className}`}>
      {showSearch && (
        <div className="google-network-map__search">
          <label htmlFor={searchId}>{t('maps.search.label')}</label>
          <input
            id={searchId}
            type="search"
            value={searchText}
            onChange={(event) => {
              setSearchText(event.target.value);
              setHasSelectedPlace(false);
              setError('');
            }}
            placeholder={t('maps.search.placeholder')}
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={suggestions.length > 0}
          />
          {searching && <span role="status">{t('maps.search.loading')}</span>}
          {!searching && !error && !hasSelectedPlace && searchText.trim().length >= 3 && suggestions.length === 0 && status === 'ready'
            && <span role="status">{t('maps.search.no_results')}</span>}
          {suggestions.length > 0 && (
            <div className="google-network-map__suggestions" role="listbox">
              {suggestions.map((suggestion, index) => (
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  key={`${suggestion.placePrediction.text}-${index}`}
                  onClick={() => chooseSuggestion(suggestion)}
                >
                  {suggestion.placePrediction.text.toString()}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {status === 'loading' && <p className="google-network-map__message" role="status">{t('maps.status.loading')}</p>}
      {status === 'missing-key' && (
        <p className="google-network-map__message" role="status">
          {t('maps.status.missing_key')}. {t('maps.status.setup')}
        </p>
      )}
      {status === 'error' && <p className="google-network-map__message text-danger" role="alert">{error}</p>}
      {status === 'ready' && error && <p className="google-network-map__message text-danger" role="alert">{error}</p>}
      <div
        ref={hostRef}
        className="google-network-map__canvas"
        style={{ height }}
        aria-label={t('maps.page.title')}
      />
      {onMapPick && status === 'ready' && (
        <p className="google-network-map__hint">{t('Select a location on the map or search for an address.')}</p>
      )}
    </div>
  );
}
