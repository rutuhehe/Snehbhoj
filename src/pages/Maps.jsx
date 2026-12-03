import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../components/common/Icon';
import PageLayout from '../components/layout/PageLayout';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useAppData } from '../context/AppDataContext';
import useTheme from '../hooks/useTheme';
import NetworkSubmissions from '../components/map/NetworkSubmissions';
import { GOOGLE_MAPS_API_KEY as API_KEY, GOOGLE_MAPS_MAP_ID as MAP_ID, loadMapsApi } from '../utils/googleMaps';

const MUMBAI = { lat: 19.076, lng: 72.8777 };

const SAMPLE_LOCATIONS = [
  {
    id: 'pickup-dadar',
    type: 'pickup',
    nameKey: 'maps.sample.pickup_dadar',
    addressKey: 'maps.sample.address_dadar_west',
    position: { lat: 19.0178, lng: 72.8478 },
  },
  {
    id: 'sorting-byculla',
    type: 'sorting',
    nameKey: 'maps.sample.sorting_byculla',
    addressKey: 'maps.sample.address_byculla',
    position: { lat: 18.9766, lng: 72.8333 },
  },
  {
    id: 'delivery-fort',
    type: 'delivery',
    nameKey: 'maps.sample.delivery_fort',
    addressKey: 'maps.sample.address_fort',
    position: { lat: 18.9322, lng: 72.8353 },
  },
  {
    id: 'pickup-matunga',
    type: 'pickup',
    nameKey: 'maps.sample.pickup_matunga',
    addressKey: 'maps.sample.address_matunga',
    position: { lat: 19.0269, lng: 72.8553 },
  },
  {
    id: 'sorting-dadar',
    type: 'sorting',
    nameKey: 'maps.sample.sorting_dadar',
    addressKey: 'maps.sample.address_dadar_east',
    position: { lat: 19.0207, lng: 72.8432 },
  },
  {
    id: 'delivery-churchgate',
    type: 'delivery',
    nameKey: 'maps.sample.delivery_churchgate',
    addressKey: 'maps.sample.address_churchgate',
    position: { lat: 18.9322, lng: 72.8264 },
  },
];

const SAMPLE_ROUTES = [
  {
    id: 'central-line',
    nameKey: 'maps.route.central',
    locationIds: ['pickup-dadar', 'sorting-byculla', 'delivery-fort'],
  },
  {
    id: 'western-line',
    nameKey: 'maps.route.western',
    locationIds: ['pickup-matunga', 'sorting-dadar', 'delivery-churchgate'],
  },
];

function makeMarkerContent(type) {
  const marker = document.createElement('span');
  marker.className = `maps-marker maps-marker--${type}`;
  const label = document.createElement('span');
  label.textContent = type === 'pickup' ? 'P' : type === 'delivery' ? 'D' : type === 'sorting' ? 'S' : '•';
  marker.append(label);
  return marker;
}

export default function Maps() {
  const { t, language } = useLanguage();
  const { roles } = useAuth();
  const { locations: savedLocations, edges: savedEdges } = useAppData();
  const isAdmin = roles.includes('ADMIN');
  const { theme } = useTheme();
  const mapHostRef = useRef(null);
  const mapViewportRef = useRef(null);
  const mapRef = useRef(null);
  const mapCameraRef = useRef(null);
  const routePolylineRef = useRef(null);
  const renderedRouteRef = useRef(null);
  const mapsLibraryRef = useRef(null);
  const markerLibraryRef = useRef(null);
  const placesLibraryRef = useRef(null);
  const searchMarkerRef = useRef(null);
  const searchedPlaceRef = useRef(null);
  const searchedPlaceNameRef = useRef('');
  const sessionTokenRef = useRef(null);
  const [mapStatus, setMapStatus] = useState(API_KEY ? 'loading' : 'missing-key');
  const [mapInstanceKey, setMapInstanceKey] = useState(0);
  const [mapError, setMapError] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [visibleTypes, setVisibleTypes] = useState(['pickup', 'delivery', 'sorting']);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(SAMPLE_ROUTES[0].id);
  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');
  const [hasSelectedPlace, setHasSelectedPlace] = useState(false);
  const [routeMetrics, setRouteMetrics] = useState(null);
  const [routeStatus, setRouteStatus] = useState('idle');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const networkLocations = useMemo(() => savedLocations
    .filter((location) => Number.isFinite(Number(location.latitude)) && Number.isFinite(Number(location.longitude))
      && location.latitude != null && location.longitude != null)
    .map((location) => ({
      id: location.id,
      sourceId: location.id,
      name: location.name,
      address: '',
      type: location.type === 'HOME' ? 'pickup' : location.type === 'OFFICE' ? 'delivery' : 'sorting',
      position: { lat: Number(location.latitude), lng: Number(location.longitude) },
    })), [savedLocations]);
  const isNetworkMode = networkLocations.length > 0;
  const mapLocations = isNetworkMode ? networkLocations : SAMPLE_LOCATIONS;
  const networkEdges = useMemo(() => {
    const locationIds = new Set(networkLocations.map((location) => location.sourceId));
    return savedEdges.filter((edge) => locationIds.has(Number(edge.from_id)) && locationIds.has(Number(edge.to_id)));
  }, [networkLocations, savedEdges]);
  const missingCoordinates = Math.max(0, savedLocations.length - networkLocations.length);

  const allVisible = visibleTypes.length === 3;
  const selectedRoute = useMemo(
    () => SAMPLE_ROUTES.find((route) => route.id === selectedRouteId) ?? SAMPLE_ROUTES[0],
    [selectedRouteId],
  );
  const routeLocations = useMemo(
    () => selectedRoute.locationIds.map((id) => SAMPLE_LOCATIONS.find((location) => location.id === id)),
    [selectedRoute],
  );
  const counts = useMemo(
    () => ({
      pickup: mapLocations.filter((location) => location.type === 'pickup').length,
      delivery: mapLocations.filter((location) => location.type === 'delivery').length,
      sorting: mapLocations.filter((location) => location.type === 'sorting').length,
    }),
    [mapLocations],
  );

  useEffect(() => {
    if (!API_KEY) {
      setMapStatus('missing-key');
      return undefined;
    }

    let active = true;
    let authFailed = false;
    const previousAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      if (typeof previousAuthFailure === 'function') previousAuthFailure();
      if (active) {
        authFailed = true;
        setMapError('maps.error.auth');
        setMapStatus('error');
      }
    };
    setMapError('');
    setMapStatus('loading');
    const currentCenter = mapRef.current?.getCenter()?.toJSON();
    if (currentCenter) {
      mapCameraRef.current = { center: currentCenter, zoom: mapRef.current.getZoom() ?? 12 };
    }
    mapRef.current = null;
    mapsLibraryRef.current = null;
    markerLibraryRef.current = null;
    placesLibraryRef.current = null;

    loadMapsApi(language)
      .then(async () => {
        const [mapsLibrary, markerLibrary, placesLibrary] = await Promise.all([
          window.google.maps.importLibrary('maps'),
          window.google.maps.importLibrary('marker'),
          window.google.maps.importLibrary('places'),
        ]);
        if (!active || authFailed || !mapHostRef.current) return;

        if (searchMarkerRef.current) {
          searchMarkerRef.current.map = null;
          searchMarkerRef.current = null;
        }
        mapHostRef.current.replaceChildren();
        const map = new mapsLibrary.Map(mapHostRef.current, {
          center: mapCameraRef.current?.center ?? MUMBAI,
          zoom: mapCameraRef.current?.zoom ?? 12,
          mapId: MAP_ID,
          colorScheme: theme === 'dark' ? 'DARK' : 'LIGHT',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: false,
          clickableIcons: false,
        });
        mapRef.current = map;
        mapsLibraryRef.current = mapsLibrary;
        markerLibraryRef.current = markerLibrary;
        placesLibraryRef.current = placesLibrary;
        setMapInstanceKey((key) => key + 1);
        setMapStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        console.error('Google Maps initialization failed:', error);
        setMapError('maps.error.generic');
        setMapStatus('error');
      });

    return () => {
      active = false;
      if (window.gm_authFailure !== previousAuthFailure) {
        window.gm_authFailure = previousAuthFailure;
      }
    };
  }, [retryCount, theme]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapRef.current || !markerLibraryRef.current) return undefined;

    const markers = mapLocations.filter((location) => visibleTypes.includes(location.type)).map((location) => {
      const marker = new markerLibraryRef.current.AdvancedMarkerElement({
        map: mapRef.current,
        position: location.position,
        title: location.nameKey ? t(location.nameKey) : location.name,
        gmpClickable: true,
        content: makeMarkerContent(location.type),
      });
      marker.addEventListener('gmp-click', () => {
        setSelectedLocation({
          ...location,
          name: location.nameKey ? t(location.nameKey) : location.name,
          address: location.addressKey ? t(location.addressKey) : location.address || t('maps.location.no_address'),
        });
      });
      return marker;
    });

    return () => markers.forEach((marker) => {
      marker.map = null;
    });
  }, [mapInstanceKey, mapStatus, visibleTypes, language, mapLocations, t]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapRef.current || !mapsLibraryRef.current || !isNetworkMode) return undefined;
    const positions = new Map(networkLocations.map((location) => [location.sourceId, location.position]));
    const lines = networkEdges.map((edge) => {
      const path = [positions.get(Number(edge.from_id)), positions.get(Number(edge.to_id))];
      return new mapsLibraryRef.current.Polyline({
        map: mapRef.current,
        path,
        geodesic: true,
        strokeColor: edge.blocked ? '#B42318' : (theme === 'dark' ? '#D99595' : '#234e50'),
        strokeOpacity: edge.blocked ? 0.6 : 0.8,
        strokeWeight: edge.blocked ? 2 : 3,
      });
    });
    return () => lines.forEach((line) => line.setMap(null));
  }, [mapInstanceKey, mapStatus, isNetworkMode, networkLocations, networkEdges, theme]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapRef.current || !mapsLibraryRef.current || !mapLocations.length) return;
    const bounds = new mapsLibraryRef.current.LatLngBounds();
    mapLocations.forEach((location) => bounds.extend(location.position));
    mapRef.current.fitBounds(bounds, 48);
  }, [mapInstanceKey, mapStatus, mapLocations]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapRef.current || !markerLibraryRef.current || !searchedPlaceRef.current) return;
    mapRef.current.setCenter(searchedPlaceRef.current);
    mapRef.current.setZoom(15);
    searchMarkerRef.current = new markerLibraryRef.current.AdvancedMarkerElement({
      map: mapRef.current,
      position: searchedPlaceRef.current,
      title: searchedPlaceNameRef.current,
      gmpClickable: true,
      content: makeMarkerContent('search'),
    });
  }, [mapInstanceKey, mapStatus]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !mapRef.current || !mapsLibraryRef.current || isNetworkMode) {
      setRouteMetrics(null);
      setRouteStatus('idle');
      return undefined;
    }

    let active = true;
    const mapsLibrary = mapsLibraryRef.current;
    const path = routeLocations.map((location) => location.position);
    const polyline = new mapsLibrary.Polyline({
      map: mapRef.current,
      path,
      geodesic: true,
      strokeColor: theme === 'dark' ? '#D99595' : '#A94343',
      strokeOpacity: 0.9,
      strokeWeight: 5,
    });
    routePolylineRef.current = polyline;
    setRouteMetrics(null);
    setRouteStatus('loading');

    if (renderedRouteRef.current !== selectedRouteId) {
      const bounds = new mapsLibrary.LatLngBounds();
      path.forEach((point) => bounds.extend(point));
      mapRef.current.fitBounds(bounds, 60);
      renderedRouteRef.current = selectedRouteId;
    }

    const loadDirections = async () => {
      try {
        const { Route } = await window.google.maps.importLibrary('routes');
        const result = await Route.computeRoutes({
          origin: path[0],
          destination: path[path.length - 1],
          intermediates: [{ location: path[1] }],
          travelMode: 'DRIVING',
          fields: ['path', 'distanceMeters', 'durationMillis'],
        });
        if (!active) return;
        const route = result.routes?.[0];
        if (!route) {
          setRouteStatus('unavailable');
          return;
        }
        if (route.path?.length) polyline.setPath(route.path);
        setRouteMetrics({
          distanceKm: Number.isFinite(route.distanceMeters) ? route.distanceMeters / 1000 : null,
          durationMinutes: Number.isFinite(route.durationMillis) ? Math.ceil(route.durationMillis / 60000) : null,
        });
        setRouteStatus('ready');
      } catch (error) {
        if (active) {
          console.error('Google Routes directions failed:', error);
          setRouteStatus('unavailable');
        }
      }
    };

    loadDirections();
    return () => {
      active = false;
      polyline.setMap(null);
      if (routePolylineRef.current === polyline) routePolylineRef.current = null;
    };
  }, [mapInstanceKey, mapStatus, selectedRouteId, theme, isNetworkMode]);

  useEffect(() => {
    if (mapStatus !== 'ready' || !placesLibraryRef.current || searchText.trim().length < 3 || hasSelectedPlace) {
      setSuggestions([]);
      setIsSearching(false);
      setSuggestionError('');
      return undefined;
    }

    let active = true;
    setIsSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const places = placesLibraryRef.current;
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new places.AutocompleteSessionToken();
        }
        const result = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: searchText.trim(),
          includedRegionCodes: ['in'],
          language: language === 'hi' ? 'hi' : 'en',
          locationBias: { circle: { center: MUMBAI, radius: 30000 } },
          sessionToken: sessionTokenRef.current,
        });
        if (active) {
          setSuggestions(
            (result.suggestions ?? [])
              .filter((suggestion) => suggestion.placePrediction)
              .slice(0, 5)
              .map((suggestion) => ({
                prediction: suggestion.placePrediction,
                label: suggestion.placePrediction.text.toString(),
              })),
          );
          setIsSearching(false);
          setSuggestionError('');
        }
      } catch (error) {
        if (active) {
          console.error('Google Places autocomplete failed:', error);
          setSuggestions([]);
          setIsSearching(false);
          setSuggestionError('maps.search.error');
        }
      }
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [hasSelectedPlace, language, mapStatus, searchText]);

  useEffect(() => {
    const onFullscreenChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const selectLocation = (location) => {
    setSelectedLocation({
      ...location,
      name: location.nameKey ? t(location.nameKey) : location.name,
      address: location.addressKey ? t(location.addressKey) : location.address || t('maps.location.no_address'),
    });
  };

  const toggleType = (type) => {
    setVisibleTypes((current) => (
      current.includes(type) ? current.filter((value) => value !== type) : [...current, type]
    ));
  };

  const showAllLocations = () => {
    setVisibleTypes(['pickup', 'delivery', 'sorting']);
    setSelectedLocation(null);
    if (mapRef.current && mapsLibraryRef.current) {
      const bounds = new mapsLibraryRef.current.LatLngBounds();
      mapLocations.forEach((location) => bounds.extend(location.position));
      mapRef.current.fitBounds(bounds, 48);
    }
  };

  const resetMap = () => {
    if (!mapRef.current) return;
    mapRef.current.setCenter(MUMBAI);
    mapRef.current.setZoom(12);
  };

  const clearSearch = () => {
    setSearchText('');
    setSuggestions([]);
    setIsSearching(false);
    setSuggestionError('');
    setHasSelectedPlace(false);
    setSelectedLocation(null);
    if (searchMarkerRef.current) {
      searchMarkerRef.current.map = null;
      searchMarkerRef.current = null;
    }
    searchedPlaceRef.current = null;
    searchedPlaceNameRef.current = '';
    sessionTokenRef.current = null;
  };

  const chooseSuggestion = async (suggestion) => {
    try {
      const place = suggestion.prediction.toPlace();
      await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
      if (!place.location || !mapRef.current || !markerLibraryRef.current) {
        setSuggestionError('maps.search.error');
        return;
      }

      const displayName = typeof place.displayName === 'string' ? place.displayName : place.displayName?.text;
      const location = {
        id: 'search-result',
        type: 'search',
        name: displayName || suggestion.label,
        address: place.formattedAddress || suggestion.label,
      };
      setSelectedLocation(location);
      setSearchText(location.name);
      setSuggestions([]);
      setHasSelectedPlace(true);
      setSuggestionError('');
      searchedPlaceRef.current = place.location;
      searchedPlaceNameRef.current = location.name;
      mapRef.current.setCenter(place.location);
      mapRef.current.setZoom(15);
      if (searchMarkerRef.current) searchMarkerRef.current.map = null;
      searchMarkerRef.current = new markerLibraryRef.current.AdvancedMarkerElement({
        map: mapRef.current,
        position: place.location,
        title: location.name,
        gmpClickable: true,
        content: makeMarkerContent('search'),
      });
      sessionTokenRef.current = null;
    } catch (error) {
      console.error('Google Places selection failed:', error);
      setSuggestionError('maps.search.error');
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (mapViewportRef.current?.requestFullscreen) await mapViewportRef.current.requestFullscreen();
    } catch (error) {
      console.error('Map fullscreen could not be changed:', error);
    }
  };

  const statusText = {
    loading: t('maps.status.loading'),
    'missing-key': t('maps.status.missing_key'),
    error: t('maps.status.error'),
  }[mapStatus];

  return (
    <PageLayout
      title="maps.page.title"
      description="maps.page.subtitle"
      actions={
        isAdmin && (
          <div className="maps-page__actions">
            <Link className="maps-text-link" to="/map-setup">
              {t('maps.manage_network')}
            </Link>
            <Link className="maps-primary-link" to="/route-results">
              {t('maps.view_routes')}
              <Icon name="arrow" size={16} />
            </Link>
          </div>
        )
      }
    >
      <div className="maps-page">
        <div className="maps-notice" role="note">
          <Icon name="info" size={18} />
          <p>
            {isNetworkMode
              ? `${t('maps.network_notice')}${missingCoordinates ? ` ${t('maps.network_missing_coordinates', { count: missingCoordinates })}` : ''}`
              : savedLocations.length
                ? t('maps.network_no_coordinates')
                : t('maps.demo_notice')}
          </p>
        </div>

        <div className="maps-toolbar">
          <div className="maps-search">
            <label htmlFor="maps-search-input">{t('maps.search.label')}</label>
            <div className="maps-search__field">
              <Icon name="map" size={18} />
              <input
                id="maps-search-input"
                type="search"
                value={searchText}
                onChange={(event) => {
                  setSearchText(event.target.value);
                  setSelectedLocation(null);
                  setHasSelectedPlace(false);
                  if (searchMarkerRef.current) {
                    searchMarkerRef.current.map = null;
                    searchMarkerRef.current = null;
                  }
                }}
                placeholder={t('maps.search.placeholder')}
                autoComplete="off"
                aria-autocomplete="list"
                aria-controls="maps-search-suggestions"
                aria-expanded={suggestions.length > 0}
                disabled={mapStatus !== 'ready'}
              />
              {searchText && (
                <button type="button" onClick={clearSearch} aria-label={t('maps.search.clear')}>
                  <Icon name="close" size={17} />
                </button>
              )}
              {suggestions.length > 0 && (
                <div className="maps-search__suggestions" id="maps-search-suggestions" role="listbox">
                  {suggestions.map((suggestion, index) => (
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      key={`${suggestion.label}-${index}`}
                      onClick={() => chooseSuggestion(suggestion)}
                    >
                      {suggestion.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {isSearching && <p className="maps-search__hint" role="status">{t('maps.search.loading')}</p>}
            {!isSearching && !suggestionError && searchText.trim().length >= 3 && !hasSelectedPlace && suggestions.length === 0 && mapStatus === 'ready' && (
              <p className="maps-search__hint" role="status">{t('maps.search.no_results')}</p>
            )}
            {suggestionError && <p className="maps-search__error" role="status">{t(suggestionError)}</p>}
          </div>
          <div className="maps-filters" role="group" aria-label={t('maps.filters.label')}>
            <span>{t('maps.filters.heading')}</span>
            <button type="button" className={allVisible ? 'is-active' : ''} aria-pressed={allVisible} onClick={() => setVisibleTypes(allVisible ? [] : ['pickup', 'delivery', 'sorting'])}>
              {t('maps.filters.all')}
            </button>
            {['pickup', 'delivery', 'sorting'].map((type) => (
              <button
                type="button"
                key={type}
                className={`maps-filter maps-filter--${type}${visibleTypes.includes(type) ? ' is-active' : ''}`}
                aria-pressed={visibleTypes.includes(type)}
                onClick={() => toggleType(type)}
              >
                <span aria-hidden="true" />
                {t(`maps.type.${type}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="maps-layout">
          <section className="maps-map card" aria-label={t('maps.map.label')}>
            <div className="maps-map__header">
              <div>
                <h2>{t('maps.map.title')}</h2>
                <p>{isNetworkMode ? t('maps.network_notice') : t('maps.map.subtitle')}</p>
              </div>
              <span className="maps-map__live-label">
                <span aria-hidden="true" />
                {t('maps.map.interactive')}
              </span>
            </div>
            <div className="maps-map__viewport" ref={mapViewportRef}>
              <div className="maps-map__canvas" ref={mapHostRef} aria-label={t('maps.map.canvas_label')} />
              {mapStatus !== 'ready' && (
                <div className={`maps-map__overlay maps-map__overlay--${mapStatus}`} role={mapStatus === 'error' ? 'alert' : 'status'}>
                  <div className="maps-map__overlay-card">
                    <span className="maps-map__overlay-icon"><Icon name={mapStatus === 'loading' ? 'map' : 'alert'} size={23} /></span>
                    <h3>{statusText}</h3>
                    {mapStatus === 'missing-key' && <p>{t('maps.status.setup')}</p>}
                    {mapStatus === 'error' && (
                      <p>
                        {mapError.startsWith('maps.') ? t(mapError) : mapError}
                        {mapError.startsWith('maps.') && <span> {t('maps.status.detail')}</span>}
                      </p>
                    )}
                    {mapStatus === 'error' && (
                      <button type="button" className="maps-control-button" onClick={() => setRetryCount((count) => count + 1)}>
                        {t('page.retry')}
                      </button>
                    )}
                  </div>
                </div>
              )}
              {mapStatus === 'ready' && (
                <div className="maps-map__controls" aria-label={t('maps.controls.label')}>
                  <button type="button" onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() ?? 12) + 1)} aria-label={t('maps.controls.zoom_in')} title={t('maps.controls.zoom_in')}>+</button>
                  <button type="button" onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() ?? 12) - 1)} aria-label={t('maps.controls.zoom_out')} title={t('maps.controls.zoom_out')}>−</button>
                  <button type="button" onClick={resetMap} aria-label={t('maps.controls.reset')} title={t('maps.controls.reset')}><Icon name="history" size={17} /></button>
                  <button type="button" onClick={toggleFullscreen} aria-label={t(isFullscreen ? 'maps.controls.exit_fullscreen' : 'maps.controls.fullscreen')} title={t(isFullscreen ? 'maps.controls.exit_fullscreen' : 'maps.controls.fullscreen')}><Icon name="eye" size={17} /></button>
                </div>
              )}
            </div>
            <div className="maps-map__footer">
              <span className="maps-map__legend"><i className="maps-filter__dot maps-filter__dot--pickup" />{t('maps.type.pickup')}</span>
              <span className="maps-map__legend"><i className="maps-filter__dot maps-filter__dot--delivery" />{t('maps.type.delivery')}</span>
              <span className="maps-map__legend"><i className="maps-filter__dot maps-filter__dot--sorting" />{t('maps.type.sorting')}</span>
              <span className="maps-map__legend maps-map__legend--route"><i />{t(isNetworkMode ? 'maps.network_connections' : 'maps.route.selected', { count: networkEdges.length })}</span>
            </div>
          </section>

          <aside className="maps-sidebar" aria-label={t('maps.sidebar.label')}>
            <section className="maps-stats" aria-label={t('maps.stats.label')}>
              {['pickup', 'delivery', 'sorting'].map((type) => (
                <div className={`maps-stat maps-stat--${type}`} key={type}>
                  <span className="maps-stat__count">{counts[type]}</span>
                  <span>{t(`maps.stats.${type}`)}</span>
                </div>
              ))}
            </section>

            <section className="maps-panel card">
              <div className="maps-panel__heading">
                <span className="maps-panel__icon"><Icon name="map" size={18} /></span>
                <h2>{t('maps.location.details')}</h2>
              </div>
              {selectedLocation ? (
                <dl className="maps-location-details">
                  <div><dt>{t('maps.location.name')}</dt><dd>{selectedLocation.nameKey ? t(selectedLocation.nameKey) : selectedLocation.name}</dd></div>
                  <div><dt>{t('maps.location.address')}</dt><dd>{selectedLocation.addressKey ? t(selectedLocation.addressKey) : selectedLocation.address || t('maps.location.no_address')}</dd></div>
                  <div><dt>{t('maps.location.type_label')}</dt><dd>{t(`maps.type.${selectedLocation.type}`)}</dd></div>
                  <div><dt>{t('maps.location.order')}</dt><dd>{t('maps.location.no_order')}</dd></div>
                </dl>
              ) : (
                <p className="maps-panel__empty">{t('maps.location.select_prompt')}</p>
              )}
            </section>

            <section className="maps-panel maps-route-panel card">
              <div className="maps-panel__heading">
                <span className="maps-panel__icon maps-panel__icon--route"><Icon name="route" size={18} /></span>
                <h2>{t('maps.route.details')}</h2>
              </div>
              {isNetworkMode ? (
                <p className="maps-route-panel__note">{t('maps.network_connections', { count: networkEdges.length })}</p>
              ) : (
                <>
                  <label className="maps-route-panel__label" htmlFor="maps-route-select">{t('maps.route.choose')}</label>
                  <select id="maps-route-select" value={selectedRouteId} onChange={(event) => setSelectedRouteId(event.target.value)}>
                    {SAMPLE_ROUTES.map((route) => <option key={route.id} value={route.id}>{t(route.nameKey)}</option>)}
                  </select>
                  <ol className="maps-route-stops">
                    {routeLocations.map((location, index) => (
                      <li key={location.id}>
                        <span className={`maps-route-stops__dot maps-route-stops__dot--${location.type}`}>{index + 1}</span>
                        <span>
                          <small>{t(`maps.route.stops.${index === 0 ? 'start' : index === routeLocations.length - 1 ? 'end' : 'middle'}`)}</small>
                          {t(location.nameKey)}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="maps-route-metrics">
                    <div>
                      <span>{t('maps.route.distance')}</span>
                      <strong>{routeStatus === 'loading' ? t('maps.route.loading') : routeMetrics?.distanceKm != null ? `${routeMetrics.distanceKm.toFixed(1)} ${t('maps.route.km')}` : t('maps.route.unavailable')}</strong>
                    </div>
                    <div>
                      <span>{t('maps.route.estimated_time')}</span>
                      <strong>{routeStatus === 'loading' ? t('maps.route.loading') : routeMetrics?.durationMinutes != null ? `${routeMetrics.durationMinutes} ${t('maps.route.minutes')}` : t('maps.route.unavailable')}</strong>
                    </div>
                  </div>
                  <p className="maps-route-panel__note">
                    {t(routeStatus === 'ready' ? 'maps.route.sample_note' : routeStatus === 'unavailable' ? 'maps.route.directions_unavailable' : 'maps.route.directions_pending')}
                  </p>
                </>
              )}
              {isAdmin && (
                <Link className="maps-route-panel__link" to="/route-results">
                  {t('maps.view_routes')} <Icon name="arrow" size={15} />
                </Link>
              )}
            </section>

            <div className="maps-sidebar__actions">
              <button type="button" className="maps-control-button maps-control-button--primary" onClick={showAllLocations} disabled={mapStatus !== 'ready'}>
                {t('maps.controls.show_all')}
              </button>
              <button type="button" className="maps-control-button" onClick={() => setVisibleTypes(['pickup', 'delivery', 'sorting'])}>
                {t('maps.controls.clear_filters')}
              </button>
            </div>
          </aside>
        </div>
        {!isAdmin && <NetworkSubmissions />}
      </div>
    </PageLayout>
  );
}
