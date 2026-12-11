import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Platform,
  Pressable,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import {
  buildDetailFromSegments,
  computePedestrianRoute,
  fetchBra,
  fetchHikeDetail,
  fetchHikesAround,
  fetchHikesByMassif,
  fetchPointElevation,
  fetchWeather,
  FRANCE_VIEW,
  loadOfflineTrips,
  MASSIFS,
  removeOfflineTrip,
  saveOfflineTrip,
  searchPlaces,
} from './src/api';
import { CURATED_HIKES, getCuratedHikesByMassif } from './src/catalog';
import { FeedbackModal } from './src/components/FeedbackModal';
import { InstallAppModal } from './src/components/InstallAppModal';
import { PeakLogo } from './src/components/PeakLogo';
import { SaveRouteModal } from './src/components/SaveRouteModal';
import { FeedbackCategory, loadFeedbacks } from './src/config';
import {
  computeRisk,
  difficultyFromDetail,
  formatElapsed,
  generateGeoJson,
  generateGpx,
  haversineKm,
  NV,
  projectPointOnRoute,
  RC,
} from './src/geo';
import { useLiveLocation } from './src/hooks/useLiveLocation';
import { MapData, MapUserPayload } from './src/MapWeb';
import { DiscoverScreen } from './src/screens/DiscoverScreen';
import { MapScreen, TappedPointInfo } from './src/screens/MapScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { SosScreen } from './src/screens/SosScreen';
import { TripScreen } from './src/screens/TripScreen';
import { SHADOW, THEME } from './src/theme';
import {
  Act,
  BasemapId,
  Bra,
  CachedResult,
  Hike,
  HikeDetail,
  LL,
  PlaceResult,
  Profile,
  SavedOfflineTrip,
  SavedTripKind,
  Season,
  TrackPoint,
  Wx,
} from './src/types';

type TabKey = 'map' | 'discover' | 'trip' | 'sos' | 'profile';

function AppContent() {
  const { width } = useWindowDimensions();
  const isWide = width >= 820;

  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [chk, setChk] = useState<Record<string, boolean>>({});
  const [tab, setTab] = useState<TabKey>('profile');
  const [discoverSubViewKey, setDiscoverSubViewKey] = useState<{
    view: 'trails' | 'offline';
    nonce: number;
  }>({ view: 'trails', nonce: 0 });

  // Filters & search — default to Global France view so all 17 French massifs shine immediately
  const [massifKey, setMassifKey] = useState<string>('all');
  const [actFilter, setActFilter] = useState<string>('');
  const [diffFilter, setDiffFilter] = useState<string>('');
  const [season, setSeason] = useState<Season>('ete');
  const [searchQuery, setSearchQuery] = useState('');

  // Instant curated hikes across all French massifs on first render
  const [hikesList, setHikesList] = useState<Hike[]>(() => CURATED_HIKES);
  const [hikesLoading, setHikesLoading] = useState(false);
  const [hikesMeta, setHikesMeta] = useState<{ ts: number; stale: boolean; label: string } | null>({
    ts: Date.now(),
    stale: false,
    label: 'France entière',
  });
  const [hikesError, setHikesError] = useState<string | null>(null);

  const [detailsMap, setDetailsMap] = useState<Record<string, CachedResult<HikeDetail>>>({});
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [wxMap, setWxMap] = useState<Record<string, CachedResult<Wx>>>({});
  const [wxLoadingId, setWxLoadingId] = useState<string | null>(null);
  const [braMap, setBraMap] = useState<Record<string, CachedResult<Bra>>>({});

  // Place geocoding
  const [placeResults, setPlaceResults] = useState<PlaceResult[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);

  // Selected (Map preview) & Active (Trip screen) hikes
  const [selectedHike, setSelectedHike] = useState<Hike | null>(null);
  const [activeHike, setActiveHike] = useState<Hike | null>(null);
  const [offlineTrips, setOfflineTrips] = useState<SavedOfflineTrip[]>([]);
  const [retTime, setRetTime] = useState('17:00');

  // Map camera, layers & interactive tap/routing
  const [basemap, setBasemap] = useState<BasemapId>('ign');
  const [mapView, setMapView] = useState<{ view: LL; zoom: number; key: number }>({
    view: FRANCE_VIEW.view,
    zoom: FRANCE_VIEW.zoom,
    key: 1,
  });
  const [fitPtsKey, setFitPtsKey] = useState(1);
  const [showSlopes, setShowSlopes] = useState(false);
  const [showTrails, setShowTrails] = useState(false); // OFF by default: no unlabelled red/blue lines!
  const [followMe, setFollowMe] = useState(false);
  const [rotateWithHeading, setRotateWithHeading] = useState(false);
  const [centerNonce, setCenterNonce] = useState(0);
  const [routeMode, setRouteMode] = useState(false);
  const [waypoints, setWaypoints] = useState<LL[]>([]);
  const [routingBusy, setRoutingBusy] = useState(false);
  const [routingError, setRoutingError] = useState<string | null>(null);
  const [tappedPoint, setTappedPoint] = useState<TappedPointInfo | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackCat, setFeedbackCat] = useState<FeedbackCategory>('field');
  const [feedbackCount, setFeedbackCount] = useState(0);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  // Only show "Installer l'app" button on Web when not already running as an installed PWA
  const isStandalonePwa =
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    (window.matchMedia?.('(display-mode: standalone)')?.matches ||
      (window.navigator as any)?.standalone === true);
  const showWebInstallBtn = Platform.OS === 'web' && !isStandalonePwa;
  const [saveModalTarget, setSaveModalTarget] = useState<{
    hike: Hike;
    detail: HikeDetail;
    kind: SavedTripKind;
    notes?: string;
    recordedDurationMs?: number;
    recordedTrack?: TrackPoint[];
  } | null>(null);

  // Real-time GPS & Compass
  const gps = useLiveLocation();

  // Inject PWA manifest + iOS Home Screen icon meta tags on Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const ensureTag = (selector: string, tag: string, attrs: Record<string, string>) => {
      if (document.head.querySelector(selector)) return;
      const el = document.createElement(tag);
      Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
      document.head.appendChild(el);
    };
    ensureTag('link[rel="manifest"]', 'link', { rel: 'manifest', href: '/manifest.json' });
    ensureTag('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' });
    ensureTag('meta[name="apple-mobile-web-app-capable"]', 'meta', { name: 'apple-mobile-web-app-capable', content: 'yes' });
    ensureTag('meta[name="apple-mobile-web-app-title"]', 'meta', { name: 'apple-mobile-web-app-title', content: 'Peak' });
    ensureTag('meta[name="theme-color"]', 'meta', { name: 'theme-color', content: '#0D3B2B' });
  }, []);

  // Bootstrap persisted data
  useEffect(() => {
    (async () => {
      try {
        const [pRaw, cRaw, saved, fbs] = await Promise.all([
          AsyncStorage.getItem('peak:p'),
          AsyncStorage.getItem('peak:chk'),
          loadOfflineTrips(),
          loadFeedbacks(),
        ]);
        if (pRaw) {
          setProfile(JSON.parse(pRaw) as Profile);
          setTab('map'); // Open directly on the interactive Map!
        }
        if (cRaw) setChk(JSON.parse(cRaw));
        setOfflineTrips(saved);
        setFeedbackCount(fbs.length);

        const initDetails: Record<string, CachedResult<HikeDetail>> = {};
        const initWx: Record<string, CachedResult<Wx>> = {};
        for (const t of saved) {
          initDetails[t.hike.id] = { data: t.detail, ts: t.savedAt, stale: false };
          if (t.wx) initWx[t.hike.id] = { data: t.wx.data, ts: t.wx.ts, stale: true };
        }
        setDetailsMap(initDetails);
        setWxMap(initWx);
      } catch {}
      setReady(true);
    })();
  }, []);

  // Auto-enable slopes overlay in winter
  useEffect(() => {
    setShowSlopes(season === 'hiver');
  }, [season]);

  // Switch to Global France view showing all 17 French massifs
  const loadGlobalView = useCallback(() => {
    setMassifKey('all');
    setHikesError(null);
    setSelectedHike(null);
    setTappedPoint(null);
    setHikesLoading(false);
    setHikesList(CURATED_HIKES);
    setHikesMeta({ ts: Date.now(), stale: false, label: 'France entière' });
    setMapView((prev) => ({ view: FRANCE_VIEW.view, zoom: FRANCE_VIEW.zoom, key: prev.key + 1 }));
    setFitPtsKey((k) => k + 1);
  }, []);

  // Load curated + OSM hikes for a specific massif
  const loadMassif = useCallback(async (key: string, force = false) => {
    if (key === 'all') {
      loadGlobalView();
      return;
    }
    const m = MASSIFS[key];
    if (!m) return;
    setMassifKey(key);
    setHikesError(null);
    setSelectedHike(null);
    setTappedPoint(null);
    // Show curated hikes immediately without waiting for network
    setHikesList(getCuratedHikesByMassif(key));
    setHikesMeta({ ts: Date.now(), stale: false, label: m.n });
    setMapView((prev) => ({ view: m.c, zoom: 11, key: prev.key + 1 }));
    setFitPtsKey((k) => k + 1);

    setHikesLoading(true);
    const res = await fetchHikesByMassif(key, force);
    setHikesLoading(false);
    if (res && res.data.length > 0) {
      setHikesList(res.data);
      setHikesMeta({ ts: res.ts, stale: res.stale, label: m.n });
    }
  }, [loadGlobalView]);

  // Enrich massif in background only when a specific massif is chosen
  useEffect(() => {
    if (ready && profile && massifKey !== 'all') {
      loadMassif(massifKey);
    }
  }, [ready, !!profile]);

  // Load BRA when configured
  useEffect(() => {
    if (!profile?.braApiKey || !MASSIFS[massifKey]) return;
    let mounted = true;
    fetchBra(massifKey, profile.braApiKey).then((res) => {
      if (mounted && res) setBraMap((prev) => ({ ...prev, [massifKey]: res }));
    });
    return () => {
      mounted = false;
    };
  }, [massifKey, profile?.braApiKey]);

  // Fetch real geometry + elevation + summit weather on demand
  const ensureHikeData = useCallback(
    async (hike: Hike, forceWx = false) => {
      let detailRes = detailsMap[hike.id] ?? null;
      if (!detailRes && !hike.isCustom) {
        setDetailLoadingId(hike.id);
        detailRes = await fetchHikeDetail(hike);
        setDetailLoadingId(null);
        if (detailRes) {
          setDetailsMap((prev) => ({ ...prev, [hike.id]: detailRes }));
        }
      }

      const summitAlt = detailRes?.data.a1 || 1600;
      if (forceWx || !wxMap[hike.id]) {
        setWxLoadingId(hike.id);
        const wRes = await fetchWeather(hike.lat, hike.lon, summitAlt, hike.id, forceWx);
        setWxLoadingId(null);
        if (wRes) {
          setWxMap((prev) => ({ ...prev, [hike.id]: wRes }));
        }
      }

      if (profile?.braApiKey && MASSIFS[hike.m] && !braMap[hike.m]) {
        const bRes = await fetchBra(hike.m, profile.braApiKey);
        if (bRes) setBraMap((prev) => ({ ...prev, [hike.m]: bRes }));
      }
    },
    [detailsMap, wxMap, braMap, profile?.braApiKey]
  );

  useEffect(() => {
    if (selectedHike) ensureHikeData(selectedHike);
  }, [selectedHike?.id]);

  useEffect(() => {
    if (activeHike) ensureHikeData(activeHike);
  }, [activeHike?.id]);

  // Auto-enable GPS on SOS screen
  useEffect(() => {
    if (tab === 'sos' && !gps.watching) {
      gps.startWatching();
    }
  }, [tab]);

  // Keep screen awake automatically while live GPS recording is active
  useEffect(() => {
    const tag = 'peak-gps-recording';
    if (gps.recording === 'active') {
      activateKeepAwakeAsync(tag).catch(() => {});
    } else {
      deactivateKeepAwake(tag).catch(() => {});
    }
    return () => {
      deactivateKeepAwake(tag).catch(() => {});
    };
  }, [gps.recording]);

  // Smooth Android hardware/gesture Back navigation instead of abruptly quitting the app
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (saveModalTarget) {
        setSaveModalTarget(null);
        return true;
      }
      if (feedbackOpen) {
        setFeedbackOpen(false);
        return true;
      }
      if (profile && tab !== 'map') {
        setTab('map');
        return true;
      }
      if (tab === 'map') {
        if (routeMode) {
          setRouteMode(false);
          setWaypoints([]);
          return true;
        }
        if (tappedPoint) {
          setTappedPoint(null);
          return true;
        }
        if (selectedHike) {
          handleDismissPreview();
          return true;
        }
      }
      return false;
    });
    return () => sub.remove();
  }, [saveModalTarget, feedbackOpen, profile, tab, routeMode, tappedPoint, selectedHike]);

  /* ---------- Cross-Tab Navigation & Interactive Map Actions ---------- */

  const handleSaveProfile = (p: Profile) => {
    setProfile(p);
    AsyncStorage.setItem('peak:p', JSON.stringify(p)).catch(() => {});
    setTab('map');
  };

  const handleOpenHikeTrip = (hike: Hike) => {
    setActiveHike(hike);
    setSelectedHike(hike);
    setTappedPoint(null);
    setRouteMode(false);
    setTab('trip');
  };

  const handlePreviewOnMap = (hike: Hike) => {
    setSelectedHike(hike);
    setTappedPoint(null);
    setRouteMode(false);
    setMapView((prev) => ({ view: [hike.lat, hike.lon], zoom: 13, key: prev.key + 1 }));
    setTab('map');
  };

  const handleCenterOnMe = async () => {
    const ok = await gps.startWatching();
    if (ok) setCenterNonce((n) => n + 1);
  };

  const handleSearchAroundCoord = async (lat: number, lon: number, label: string) => {
    setHikesLoading(true);
    setHikesError(null);
    setSelectedHike(null);
    setTappedPoint(null);
    setMapView((prev) => ({ view: [lat, lon], zoom: 13, key: prev.key + 1 }));
    const res = await fetchHikesAround(lat, lon, label, 15000);
    setHikesLoading(false);
    if (res && res.data.length > 0) {
      setHikesList(res.data);
      setHikesMeta({ ts: res.ts, stale: res.stale, label });
      setFitPtsKey((k) => k + 1);
    } else {
      setHikesError(
        `Aucun sentier balisé trouvé autour de « ${label} ». Touchez la carte ou utilisez « Tracer A → B ».`
      );
    }
  };

  const handleAroundMe = async (jumpToMap = true) => {
    if (jumpToMap) {
      setRouteMode(false);
      setTab('map');
    }
    setHikesLoading(true);
    const ok = await gps.startWatching();
    const loc = gps.location ?? (ok ? await gps.refreshOnce() : null);
    if (!loc) {
      setHikesLoading(false);
      setHikesError('Position GPS requise pour chercher les sentiers autour de vous.');
      return;
    }
    setCenterNonce((n) => n + 1);
    await handleSearchAroundCoord(loc.lat, loc.lon, 'Autour de moi');
  };

  const handlePlaceSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    setSearchingPlaces(true);
    const results = await searchPlaces(searchQuery);
    setSearchingPlaces(false);
    setPlaceResults(results);
  };

  const handlePickPlace = async (place: PlaceResult) => {
    setPlaceResults([]);
    setSearchQuery('');
    setTab('map');
    await handleSearchAroundCoord(place.lat, place.lon, place.name);
  };

  const handleMapClick = async (lat: number, lon: number) => {
    if (routeMode) {
      setRoutingError(null);
      setWaypoints((prev) => [...prev, [lat, lon]]);
      return;
    }
    // Interactive tap anywhere on the map: show point card + fetch real altitude!
    setSelectedHike(null);
    setTappedPoint({ lat, lon, alt: null, loadingAlt: true });
    const alt = await fetchPointElevation(lat, lon);
    setTappedPoint((prev) =>
      prev && prev.lat === lat && prev.lon === lon ? { ...prev, alt, loadingAlt: false } : prev
    );
  };

  const handleAddMyPosWaypoint = async () => {
    const loc = gps.location ?? (await gps.refreshOnce());
    if (!loc) {
      setRoutingError('Impossible d’obtenir votre position GPS.');
      return;
    }
    setWaypoints((prev) => [[loc.lat, loc.lon], ...prev]);
  };

  const computeAndSelectCustomRoute = async (pts: LL[], label?: string) => {
    setRoutingBusy(true);
    setRoutingError(null);
    try {
      const detail = await computePedestrianRoute(pts);
      const id = `custom:${Date.now()}`;
      const start = pts[0];
      const customHike: Hike = {
        id,
        m: 'custom',
        mLabel: 'Itinéraire tracé (IGN)',
        n: label || `Itinéraire personnalisé (${detail.km} km)`,
        a: 'rando',
        lat: start[0],
        lon: start[1],
        sac: '',
        d: difficultyFromDetail(1, detail),
        isCustom: true,
      };
      setDetailsMap((prev) => ({
        ...prev,
        [id]: { data: detail, ts: Date.now(), stale: false },
      }));
      setHikesList((prev) => [customHike, ...prev]);
      setSelectedHike(customHike);
      setRouteMode(false);
      setWaypoints([]);
      setTappedPoint(null);
      const wRes = await fetchWeather(start[0], start[1], detail.a1 || 1500, id);
      if (wRes) setWxMap((prev) => ({ ...prev, [id]: wRes }));
    } catch (err: any) {
      setRoutingError(err?.message || 'Erreur lors du calcul de l’itinéraire.');
    } finally {
      setRoutingBusy(false);
    }
  };

  const handleDismissPreview = () => {
    const toDrop = selectedHike;
    setSelectedHike(null);
    // If dismissing an unsaved custom route, remove it cleanly from the temporary list
    if (toDrop?.isCustom && !offlineTrips.some((t) => t.hike.id === toDrop.id)) {
      setHikesList((prev) => prev.filter((h) => h.id !== toDrop.id));
    }
    // If no live GPS recording is running, also clear the route from the map immediately
    if (gps.recording === 'idle' && activeHike && (!toDrop || activeHike.id === toDrop.id)) {
      setActiveHike(null);
    }
  };

  const handleComputeRoute = async () => {
    if (waypoints.length < 2) {
      setRoutingError('Placez au moins 2 points (départ et arrivée).');
      return;
    }
    await computeAndSelectCustomRoute(waypoints);
  };

  const handleRouteToTappedPoint = async () => {
    if (!tappedPoint) return;
    const target: LL = [tappedPoint.lat, tappedPoint.lon];
    const loc = gps.location ?? (await gps.refreshOnce());
    // If GPS is available and within reasonable hiking distance (<= 50 km), compute directly!
    if (loc && haversineKm([loc.lat, loc.lon], target) <= 50) {
      await computeAndSelectCustomRoute(
        [[loc.lat, loc.lon], target],
        tappedPoint.alt != null ? `Vers point ${tappedPoint.alt} m` : 'Itinéraire vers point choisi'
      );
      return;
    }
    // Otherwise start A->B route planner with this point so user picks departure point
    setTappedPoint(null);
    setRouteMode(true);
    setWaypoints([target]);
    setRoutingError(
      loc
        ? 'Ce point est à plus de 50 km de vous : touchez la carte pour choisir votre point de départ.'
        : 'Activez le GPS ou touchez un second point sur la carte pour calculer l’itinéraire.'
    );
  };

  const toggleCheck = (key: string) => {
    const next = { ...chk, [key]: !chk[key] };
    setChk(next);
    AsyncStorage.setItem('peak:chk', JSON.stringify(next)).catch(() => {});
  };

  const openSaveModalForHike = (hike: Hike) => {
    const detail = detailsMap[hike.id]?.data;
    if (!detail) return;
    const existing = offlineTrips.find((t) => t.hike.id === hike.id);
    setSaveModalTarget({
      hike: existing ? existing.hike : hike,
      detail,
      kind: existing?.kind ?? (hike.isCustom ? 'custom' : 'offline'),
      notes: existing?.notes ?? '',
      recordedDurationMs: existing?.recordedDurationMs,
      recordedTrack: existing?.recordedTrack,
    });
  };

  const openSaveModalForRecordedTrack = async () => {
    const pts: LL[] = gps.track.map((pt) => [pt.lat, pt.lon] as LL);
    let detail: HikeDetail | null = activeHike ? detailsMap[activeHike.id]?.data ?? null : null;
    if (pts.length >= 2) {
      try {
        detail = await buildDetailFromSegments([pts]);
      } catch {}
    }
    if (!detail) {
      Alert.alert('Trace trop courte', 'Marchez quelques mètres pour enregistrer une trace GPS.');
      return;
    }
    const start = pts[0] ?? (activeHike ? [activeHike.lat, activeHike.lon] : [45.36, 5.82]);
    const dateLabel = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
    const baseName = activeHike ? `${activeHike.n} (${dateLabel})` : `Sortie du ${dateLabel}`;
    const recHike: Hike = {
      id: `recorded:${Date.now()}`,
      m: activeHike?.m ?? 'custom',
      mLabel: activeHike?.mLabel ?? 'Sortie GPS',
      n: baseName,
      a: activeHike?.a ?? 'rando',
      lat: start[0],
      lon: start[1],
      sac: '',
      d: difficultyFromDetail(1, detail),
      isCustom: true,
    };
    setSaveModalTarget({
      hike: recHike,
      detail,
      kind: 'recorded',
      notes: '',
      recordedDurationMs: gps.elapsedMs,
      recordedTrack: [...gps.track],
    });
  };

  const handleConfirmSaveRoute = async ({
    name,
    act,
    notes,
  }: {
    name: string;
    act: Act;
    notes: string;
  }) => {
    if (!saveModalTarget) return;
    const updatedHike: Hike = { ...saveModalTarget.hike, n: name, a: act };
    const wx = wxMap[updatedHike.id];
    const bra = braMap[updatedHike.m];
    const next = await saveOfflineTrip({
      hike: updatedHike,
      detail: saveModalTarget.detail,
      kind: saveModalTarget.kind,
      notes,
      recordedDurationMs: saveModalTarget.recordedDurationMs,
      recordedTrack: saveModalTarget.recordedTrack,
      wx: wx ? { data: wx.data, ts: wx.ts } : undefined,
      bra: bra ? { data: bra.data, ts: bra.ts } : undefined,
      savedAt: Date.now(),
    });
    setOfflineTrips(next);
    setDetailsMap((prev) => ({
      ...prev,
      [updatedHike.id]: { data: saveModalTarget.detail, ts: Date.now(), stale: false },
    }));
    // Sync renamed title across live lists/active hike
    setHikesList((prev) => prev.map((h) => (h.id === updatedHike.id ? updatedHike : h)));
    if (selectedHike?.id === updatedHike.id) setSelectedHike(updatedHike);
    if (activeHike?.id === updatedHike.id) setActiveHike(updatedHike);

    if (saveModalTarget.kind === 'recorded') {
      gps.resetRecording();
      setFollowMe(false);
      setRotateWithHeading(false);
    }
  };

  const handleStopRecording = () => {
    const finish = (openFeedbackAfter: boolean) => {
      gps.resetRecording();
      setFollowMe(false);
      setRotateWithHeading(false);
      if (openFeedbackAfter) {
        setFeedbackCat('field');
        setFeedbackOpen(true);
      }
    };

    const summary = `Durée : ${formatElapsed(gps.elapsedMs)} · ${gps.trackStats.km} km · +${gps.trackStats.dp} m`;
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.confirm(`Arrêter le suivi GPS ?\n${summary}`)) {
        finish(false);
      }
      return;
    }

    Alert.alert('Arrêter la sortie en cours ?', summary, [
      { text: 'Continuer', style: 'cancel' },
      {
        text: '💾 Sauvegarder dans Mes parcours',
        onPress: () => openSaveModalForRecordedTrack(),
      },
      { text: 'Arrêter sans sauver', style: 'destructive', onPress: () => finish(false) },
    ]);
  };

  const handleExportGpx = async (hike: Hike, explicitDetail?: HikeDetail, explicitTrack?: TrackPoint[]) => {
    const det = explicitDetail ?? detailsMap[hike.id]?.data;
    if (!det) return;
    const trk = explicitTrack ?? (gps.track.length > 1 ? gps.track : undefined);
    const gpx = generateGpx(hike.n, det.segments, trk);
    await Share.share({ title: `${hike.n}.gpx`, message: gpx });
  };

  const handleExportGeoJson = async (
    hike: Hike,
    explicitDetail?: HikeDetail,
    notes?: string,
    explicitTrack?: TrackPoint[]
  ) => {
    const det = explicitDetail ?? detailsMap[hike.id]?.data;
    if (!det) return;
    const trk = explicitTrack ?? (gps.track.length > 1 ? gps.track : undefined);
    const gj = generateGeoJson(
      hike.n,
      det.segments,
      { km: det.km, dp: det.dp, a0: det.a0, a1: det.a1, notes },
      trk
    );
    await Share.share({ title: `${hike.n}.geojson`, message: gj });
  };

  // Filtered hikes
  const filteredHikes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return hikesList.filter((h) => {
      if (actFilter && h.a !== actFilter) return false;
      const effDiff = difficultyFromDetail(h.d, detailsMap[h.id]?.data);
      if (diffFilter && String(effDiff) !== diffFilter) return false;
      if (q && !h.n.toLowerCase().includes(q) && !h.mLabel.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [hikesList, actFilter, diffFilter, searchQuery, detailsMap]);

  // Live projection onto active route
  const activeDetail = activeHike ? detailsMap[activeHike.id]?.data ?? null : null;
  const liveProjection = useMemo(() => {
    if (!gps.location || !activeDetail) return null;
    return projectPointOnRoute([gps.location.lat, gps.location.lon], activeDetail);
  }, [gps.location, activeDetail]);

  // Map data payloads
  const userMapPayload: MapUserPayload = useMemo(
    () => ({
      loc: gps.location,
      heading: gps.heading,
      track: gps.track.map((pt) => [pt.lat, pt.lon] as LL),
      follow: followMe,
      rotateWithHeading,
      lockPan: gps.recording === 'active' && followMe,
      centerNonce,
    }),
    [gps.location, gps.heading, gps.track, gps.recording, followMe, rotateWithHeading, centerNonce]
  );

  const explorerMapData: MapData = useMemo(() => {
    const displayedHike = selectedHike ?? activeHike;
    const selDetail = displayedHike ? detailsMap[displayedHike.id]?.data : null;
    const ptsList = filteredHikes.map((h) => {
      const d = detailsMap[h.id]?.data;
      const r = computeRisk(h, season, profile, d, wxMap[h.id]?.data, braMap[h.m]?.data);
      return {
        id: h.id,
        lat: h.lat,
        lon: h.lon,
        c: RC[r.n],
        sel: displayedHike?.id === h.id,
        label: h.n,
        act: h.a,
      };
    });
    // Ensure active hike marker is always present on the big map even if another massif filter is chosen
    if (activeHike && !ptsList.some((p) => p.id === activeHike.id)) {
      const d = detailsMap[activeHike.id]?.data;
      const r = computeRisk(activeHike, season, profile, d, wxMap[activeHike.id]?.data, braMap[activeHike.m]?.data);
      ptsList.push({
        id: activeHike.id,
        lat: activeHike.lat,
        lon: activeHike.lon,
        c: RC[r.n],
        sel: displayedHike?.id === activeHike.id,
        label: activeHike.n,
        act: activeHike.a,
      });
    }
    return {
      pts: ptsList,
      segments: selDetail ? selDetail.segments : null,
      waypoints: routeMode ? waypoints : [],
      tappedPoint: tappedPoint ? [tappedPoint.lat, tappedPoint.lon] : null,
      basemap,
      scaleTop: isWide ? 10 : 108,
      fit: !!selDetail && !routeMode && !followMe,
      fitKey: selDetail && displayedHike ? `${displayedHike.id}:${selDetail.km}` : undefined,
      fitPtsKey,
      view: mapView.view,
      zoom: mapView.zoom,
      viewKey: mapView.key,
      showSlopes,
      showTrails,
      routeMode,
    };
  }, [
    filteredHikes,
    selectedHike,
    activeHike,
    detailsMap,
    wxMap,
    braMap,
    season,
    profile,
    routeMode,
    waypoints,
    tappedPoint,
    basemap,
    mapView,
    fitPtsKey,
    showSlopes,
    showTrails,
    isWide,
    followMe,
  ]);

  const tripMapData: MapData = useMemo(() => {
    if (!activeHike) return { pts: [], segments: null, basemap, compact: true, scaleTop: 8, showSlopes, showTrails };
    const d = detailsMap[activeHike.id]?.data;
    return {
      // Only show pin before route loads; once route is loaded, D (start) and A (end) frame it cleanly
      pts: d
        ? []
        : [
            {
              id: activeHike.id,
              lat: activeHike.lat,
              lon: activeHike.lon,
              c: THEME.primaryMid,
              sel: true,
              label: activeHike.n,
              act: activeHike.a,
            },
          ],
      segments: d ? d.segments : null,
      basemap,
      compact: true,
      scaleTop: 8,
      fit: !!d && !followMe,
      fitKey: d ? `trip:${activeHike.id}:${d.km}` : undefined,
      view: d ? undefined : [activeHike.lat, activeHike.lon],
      zoom: 13,
      viewKey: d ? undefined : activeHike.id,
      showSlopes,
      showTrails,
      routeMode: false,
    };
  }, [activeHike, detailsMap, basemap, showSlopes, showTrails, followMe]);

  if (!ready) {
    return (
      <SafeAreaView style={[s.root, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={THEME.primary} />
      </SafeAreaView>
    );
  }

  const navItems: { key: TabKey; icon: string; label: string; badge?: boolean }[] = [
    { key: 'map', icon: '🗺', label: 'Carte' },
    { key: 'discover', icon: '🏔', label: 'Découvrir' },
    { key: 'trip', icon: '🥾', label: 'Ma sortie', badge: !!activeHike },
    { key: 'sos', icon: '🆘', label: 'SOS' },
  ];

  return (
    <SafeAreaView style={s.root} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />

      {/* Top Navigation Header */}
      <View style={s.header}>
        <View style={[s.headerInner, isWide && s.headerInnerWide]}>
          <Pressable style={s.brandBtn} onPress={() => profile && setTab('map')}>
            <PeakLogo size={34} withWordmark />
          </Pressable>

          {isWide && profile && (
            <View style={s.webNav}>
              {navItems.map((item) => {
                const active = tab === item.key;
                return (
                  <Pressable
                    key={item.key}
                    style={[s.webNavBtn, active && s.webNavBtnActive]}
                    onPress={() => setTab(item.key)}
                  >
                    <Text
                      style={{
                        fontSize: 14,
                        fontWeight: active ? '700' : '500',
                        color: active ? THEME.primary : THEME.textSecondary,
                      }}
                    >
                      {item.label}
                    </Text>
                    {item.badge && !active && <View style={s.navDot} />}
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {gps.recording === 'active' && (
              <Pressable style={s.livePill} onPress={() => setTab('trip')}>
                <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>● EN DIRECT</Text>
              </Pressable>
            )}
            {showWebInstallBtn && (
              <Pressable style={s.installBtn} onPress={() => setInstallModalOpen(true)}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
                  {isWide ? '📲 Télécharger l’app' : '📲 App'}
                </Text>
              </Pressable>
            )}
            {profile && (
              <Pressable
                style={s.betaBtn}
                onPress={() => {
                  setFeedbackCat(tab === 'map' ? 'map' : 'field');
                  setFeedbackOpen(true);
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primary }}>💬 Avis</Text>
              </Pressable>
            )}
            {profile && (
              <Pressable
                style={[s.profileBtn, tab === 'profile' && s.profileBtnActive]}
                onPress={() => setTab('profile')}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '600',
                    color: tab === 'profile' ? THEME.primary : THEME.text,
                  }}
                >
                  👤 {profile.nom || NV[profile.n]}
                </Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      {/* Active Screen Viewport */}
      <View style={s.body}>
        {tab === 'profile' && (
          <ProfileScreen
            isWide={isWide}
            initial={profile}
            offlineCount={offlineTrips.length}
            feedbackCount={feedbackCount}
            onSave={handleSaveProfile}
            onGoOffline={() => {
              setDiscoverSubViewKey((k) => ({ view: 'offline', nonce: k.nonce + 1 }));
              setTab('discover');
            }}
            onOpenFeedback={() => {
              setFeedbackCat('field');
              setFeedbackOpen(true);
            }}
          />
        )}

        {tab === 'map' && (
          <MapScreen
            isWide={isWide}
            profile={profile}
            season={season}
            setSeason={setSeason}
            massifKey={massifKey}
            onSelectMassif={(k) => loadMassif(k)}
            onGlobalView={loadGlobalView}
            onAroundMe={() => handleAroundMe(false)}
            searchQuery={searchQuery}
            setSearchQuery={(v) => {
              setSearchQuery(v);
              if (!v.trim()) setPlaceResults([]);
            }}
            placeResults={placeResults}
            searchingPlaces={searchingPlaces}
            onPlaceSearch={handlePlaceSearch}
            onPickPlace={handlePickPlace}
            hikes={filteredHikes}
            hikesLoading={hikesLoading}
            hikesLabel={hikesMeta?.label ?? (massifKey === 'all' ? 'France entière' : MASSIFS[massifKey]?.n ?? 'Massif')}
            selectedHike={selectedHike}
            activeHike={activeHike}
            recording={gps.recording}
            elapsedMs={gps.elapsedMs}
            trackStats={gps.trackStats}
            liveProjection={liveProjection}
            onPauseRecording={() => {
              gps.pauseRecording();
              setFollowMe(false);
              setRotateWithHeading(false);
            }}
            onStartRecording={async () => {
              const ok = await gps.startRecording();
              if (ok) {
                setFollowMe(true);
                setCenterNonce((n) => n + 1);
              }
            }}
            onStopRecording={handleStopRecording}
            onSelectHike={(h) => {
              setTappedPoint(null);
              if (h === null) handleDismissPreview();
              else setSelectedHike(h);
            }}
            onOpenTrip={handleOpenHikeTrip}
            onSaveHikePrompt={openSaveModalForHike}
            isHikeSaved={(id) => offlineTrips.some((t) => t.hike.id === id)}
            detailsMap={detailsMap}
            detailLoadingId={detailLoadingId}
            wxMap={wxMap}
            braMap={braMap}
            mapData={explorerMapData}
            userPayload={userMapPayload}
            basemap={basemap}
            setBasemap={setBasemap}
            gpsWatching={gps.watching}
            gpsError={gps.error}
            onCenterOnMe={handleCenterOnMe}
            followMe={followMe}
            rotateWithHeading={rotateWithHeading}
            onCycleGpsMode={async () => {
              if (!gps.watching) {
                const ok = await gps.startWatching();
                if (ok) {
                  setFollowMe(true);
                  setRotateWithHeading(false);
                  setCenterNonce((n) => n + 1);
                }
              } else if (!rotateWithHeading) {
                setFollowMe(true);
                setRotateWithHeading(true);
                setCenterNonce((n) => n + 1);
              } else {
                setRotateWithHeading(false);
                setFollowMe(false);
              }
            }}
            onResetNorth={() => {
              setRotateWithHeading(false);
              setFollowMe(false);
            }}
            showSlopes={showSlopes}
            setShowSlopes={setShowSlopes}
            showTrails={showTrails}
            setShowTrails={setShowTrails}
            routeMode={routeMode}
            setRouteMode={setRouteMode}
            waypoints={waypoints}
            setWaypoints={setWaypoints}
            onMapClick={handleMapClick}
            onAddMyPosWaypoint={handleAddMyPosWaypoint}
            onComputeRoute={handleComputeRoute}
            routingBusy={routingBusy}
            routingError={routingError}
            tappedPoint={tappedPoint}
            onClearTappedPoint={() => setTappedPoint(null)}
            onRouteToTappedPoint={handleRouteToTappedPoint}
            onSearchAroundTappedPoint={() =>
              tappedPoint &&
              handleSearchAroundCoord(tappedPoint.lat, tappedPoint.lon, 'Autour du point')
            }
            onStartRouteFromTappedPoint={() => {
              if (!tappedPoint) return;
              const pt: LL = [tappedPoint.lat, tappedPoint.lon];
              setTappedPoint(null);
              setRouteMode(true);
              setWaypoints([pt]);
            }}
          />
        )}

        {tab === 'discover' && (
          <DiscoverScreen
            key={`disc-${discoverSubViewKey.nonce}`}
            initialSubView={discoverSubViewKey.view}
            isWide={isWide}
            profile={profile}
            season={season}
            setSeason={setSeason}
            massifKey={massifKey}
            actFilter={actFilter}
            setActFilter={setActFilter}
            diffFilter={diffFilter}
            setDiffFilter={setDiffFilter}
            searchQuery={searchQuery}
            setSearchQuery={(v) => {
              setSearchQuery(v);
              if (!v.trim()) setPlaceResults([]);
            }}
            placeResults={placeResults}
            searchingPlaces={searchingPlaces}
            onPlaceSearch={handlePlaceSearch}
            onPickPlace={handlePickPlace}
            onSelectMassif={(k) => loadMassif(k)}
            onGlobalView={loadGlobalView}
            onOpenMap={() => setTab('map')}
            onAroundMe={() => handleAroundMe(true)}
            onStartCustomRoute={() => {
              setTappedPoint(null);
              setRouteMode(true);
              setWaypoints([]);
              setTab('map');
            }}
            onOpenHike={handleOpenHikeTrip}
            onPreviewOnMap={handlePreviewOnMap}
            activeHike={activeHike}
            isRecording={gps.recording === 'active'}
            onResumeTrip={() => setTab('trip')}
            hikes={filteredHikes}
            hikesLoading={hikesLoading}
            hikesError={hikesError}
            hikesMeta={hikesMeta}
            detailsMap={detailsMap}
            wxMap={wxMap}
            braMap={braMap}
            offlineTrips={offlineTrips}
            onOpenOfflineTrip={(trip) => {
              setDetailsMap((prev) => ({
                ...prev,
                [trip.hike.id]: { data: trip.detail, ts: trip.savedAt, stale: false },
              }));
              handleOpenHikeTrip(trip.hike);
            }}
            onEditOfflineTrip={(trip) =>
              setSaveModalTarget({
                hike: trip.hike,
                detail: trip.detail,
                kind: trip.kind ?? (trip.hike.isCustom ? 'custom' : 'offline'),
                notes: trip.notes ?? '',
                recordedDurationMs: trip.recordedDurationMs,
                recordedTrack: trip.recordedTrack,
              })
            }
            onExportTripGpx={(trip) => handleExportGpx(trip.hike, trip.detail, trip.recordedTrack)}
            onExportTripGeoJson={(trip) =>
              handleExportGeoJson(trip.hike, trip.detail, trip.notes, trip.recordedTrack)
            }
            onDeleteOfflineTrip={async (id) => {
              const next = await removeOfflineTrip(id);
              setOfflineTrips(next);
            }}
          />
        )}

        {tab === 'trip' && (
          <TripScreen
            isWide={isWide}
            hike={activeHike}
            profile={profile}
            season={season}
            setSeason={setSeason}
            detailRes={activeHike ? detailsMap[activeHike.id] ?? null : null}
            detailLoading={!!activeHike && detailLoadingId === activeHike.id}
            wxRes={activeHike ? wxMap[activeHike.id] ?? null : null}
            wxLoading={!!activeHike && wxLoadingId === activeHike.id}
            braRes={activeHike ? braMap[activeHike.m] ?? null : null}
            onRefreshWeather={() => activeHike && ensureHikeData(activeHike, true)}
            chk={chk}
            onToggleCheck={toggleCheck}
            retTime={retTime}
            setRetTime={setRetTime}
            isSavedOffline={!!activeHike && offlineTrips.some((t) => t.hike.id === activeHike.id)}
            onSaveOffline={() => activeHike && openSaveModalForHike(activeHike)}
            onExportGpx={() => activeHike && handleExportGpx(activeHike)}
            onExportGeoJson={() => activeHike && handleExportGeoJson(activeHike)}
            onGoDiscover={() => setTab('discover')}
            onOpenOnMap={() => {
              if (activeHike) setSelectedHike(activeHike);
              setRouteMode(false);
              setTab('map');
            }}
            onGoSos={() => setTab('sos')}
            onOpenFeedback={() => {
              setFeedbackCat('field');
              setFeedbackOpen(true);
            }}
            mapData={tripMapData}
            userPayload={userMapPayload}
            gpsLocation={gps.location}
            recording={gps.recording}
            elapsedMs={gps.elapsedMs}
            trackStats={gps.trackStats}
            trackLength={gps.track.length}
            liveProjection={liveProjection}
            onStartRecording={async () => {
              const ok = await gps.startRecording();
              if (ok) {
                setFollowMe(true);
                setCenterNonce((n) => n + 1);
              }
            }}
            onPauseRecording={() => {
              gps.pauseRecording();
              setFollowMe(false);
              setRotateWithHeading(false);
            }}
            onResetRecording={handleStopRecording}
          />
        )}

        {tab === 'sos' && (
          <SosScreen
            isWide={isWide}
            location={gps.location}
            error={gps.error}
            onRefresh={gps.refreshOnce}
            onShowOnMap={async () => {
              setTab('map');
              await handleCenterOnMe();
            }}
          />
        )}
      </View>

      {/* Mobile Bottom Navigation Bar */}
      {!isWide && profile && (
        <View style={s.bottomNav}>
          {navItems.map((item) => {
            const active = tab === item.key;
            return (
              <Pressable key={item.key} style={s.bottomTab} onPress={() => setTab(item.key)}>
                <View style={[s.bottomIconWrap, active && s.bottomIconWrapActive]}>
                  <Text style={{ fontSize: 17 }}>{item.icon}</Text>
                  {item.badge && !active && <View style={s.bottomDot} />}
                </View>
                <Text
                  style={{
                    fontSize: 11,
                    marginTop: 2,
                    fontWeight: active ? '700' : '500',
                    color: active ? THEME.primary : THEME.textMuted,
                  }}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {/* Dedicated Save / Rename / Export Modal for Custom & Recorded Routes */}
      <SaveRouteModal
        visible={!!saveModalTarget}
        onClose={() => setSaveModalTarget(null)}
        initialName={saveModalTarget?.hike.n ?? ''}
        initialAct={saveModalTarget?.hike.a ?? 'rando'}
        initialNotes={saveModalTarget?.notes ?? ''}
        kind={saveModalTarget?.kind ?? 'custom'}
        statsSummary={
          saveModalTarget
            ? `${saveModalTarget.detail.km} km · +${saveModalTarget.detail.dp} m`
            : undefined
        }
        onConfirmSave={handleConfirmSaveRoute}
        onExportGpx={
          saveModalTarget
            ? () =>
                handleExportGpx(
                  saveModalTarget.hike,
                  saveModalTarget.detail,
                  saveModalTarget.recordedTrack
                )
            : undefined
        }
        onExportGeoJson={
          saveModalTarget
            ? () =>
                handleExportGeoJson(
                  saveModalTarget.hike,
                  saveModalTarget.detail,
                  saveModalTarget.notes,
                  saveModalTarget.recordedTrack
                )
            : undefined
        }
      />

      {/* Web-only Install App Modal (Android APK + iPhone PWA) */}
      {showWebInstallBtn && (
        <InstallAppModal
          visible={installModalOpen}
          onClose={() => setInstallModalOpen(false)}
        />
      )}

      {/* Built-in Beta Feedback Modal (offline-safe) */}
      <FeedbackModal
        visible={feedbackOpen}
        onClose={() => setFeedbackOpen(false)}
        testerName={profile?.nom ?? ''}
        initialCategory={feedbackCat}
        onCountChange={setFeedbackCount}
        context={{
          screen: tab,
          hikeName: activeHike?.n ?? selectedHike?.n,
          massif: hikesMeta?.label ?? massifKey,
          season,
          hasGps: !!gps.location,
          recordedKm: gps.trackStats.km || undefined,
        }}
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppContent />
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: THEME.surface,
  },
  header: {
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderColor: THEME.border,
    ...SHADOW,
    zIndex: 40,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
  },
  headerInnerWide: {
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 28,
    height: 62,
  },
  brandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
  },
  brandName: {
    fontSize: 19,
    fontWeight: '800',
    color: THEME.primary,
    letterSpacing: -0.4,
  },
  webNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.surfaceAlt,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  webNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
  },
  webNavBtnActive: {
    backgroundColor: THEME.surface,
    ...SHADOW,
  },
  navDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.primaryMid,
  },
  livePill: {
    backgroundColor: THEME.danger,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  betaBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
  },
  installBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.primary,
  },
  profileBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    backgroundColor: THEME.surface,
  },
  profileBtnActive: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
  },
  body: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  bottomNav: {
    flexDirection: 'row',
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderColor: THEME.border,
    paddingTop: 6,
    paddingBottom: 6,
    ...SHADOW,
  },
  bottomTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomIconWrap: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 999,
    position: 'relative',
  },
  bottomIconWrapActive: {
    backgroundColor: THEME.primarySoft,
  },
  bottomDot: {
    position: 'absolute',
    top: 3,
    right: 8,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: THEME.primaryMid,
  },
});
