import AsyncStorage from '@react-native-async-storage/async-storage';
import { getCuratedHikesByMassif } from './catalog';
import {
  chainWays,
  computeDominantAspect,
  difficultyFromSac,
  downsamplePolyline,
  haversineKm,
} from './geo';
import {
  Act,
  Bra,
  CachedResult,
  Hike,
  HikeDetail,
  LL,
  Massif,
  PlaceResult,
  SavedOfflineTrip,
  Wx,
} from './types';

// Official French mountain massifs with Météo-France BRA IDs & web URLs
export const MASSIFS: Record<string, Massif> = {
  // Alpes du Nord
  chartreuse: {
    id: 'chartreuse',
    n: 'Chartreuse',
    bbox: [45.22, 5.68, 45.54, 5.96],
    braId: 7,
    braSlug: 'alpes-du-nord/chartreuse',
    c: [45.36, 5.82],
  },
  belledonne: {
    id: 'belledonne',
    n: 'Belledonne',
    bbox: [45.08, 5.85, 45.52, 6.26],
    braId: 8,
    braSlug: 'alpes-du-nord/belledonne',
    c: [45.20, 5.98],
  },
  vanoise: {
    id: 'vanoise',
    n: 'Vanoise',
    bbox: [45.24, 6.52, 45.56, 7.05],
    braId: 10,
    braSlug: 'alpes-du-nord/vanoise',
    c: [45.38, 6.76],
  },
  vercors: {
    id: 'vercors',
    n: 'Vercors',
    bbox: [44.78, 5.28, 45.22, 5.68],
    braId: 14,
    braSlug: 'alpes-du-nord/vercors',
    c: [45.03, 5.56],
  },
  montblanc: {
    id: 'montblanc',
    n: 'Mont-Blanc',
    bbox: [45.78, 6.72, 46.06, 7.06],
    braId: 3,
    braSlug: 'alpes-du-nord/mont-blanc',
    c: [45.95, 6.90],
  },
  oisans: {
    id: 'oisans',
    n: 'Oisans / Écrins',
    bbox: [44.82, 5.95, 45.14, 6.48],
    braId: 15,
    braSlug: 'alpes-du-nord/oisans',
    c: [44.98, 6.22],
  },
  aravis: {
    id: 'aravis',
    n: 'Aravis',
    bbox: [45.78, 6.25, 46.06, 6.62],
    braId: 2,
    braSlug: 'alpes-du-nord/aravis',
    c: [45.93, 6.49],
  },
  bauges: {
    id: 'bauges',
    n: 'Bauges',
    bbox: [45.54, 5.96, 45.82, 6.32],
    braId: 4,
    braSlug: 'alpes-du-nord/bauges',
    c: [45.67, 6.14],
  },
  chablais: {
    id: 'chablais',
    n: 'Chablais',
    bbox: [46.08, 6.45, 46.40, 6.86],
    braId: 1,
    braSlug: 'alpes-du-nord/chablais',
    c: [46.25, 6.70],
  },
  // Alpes du Sud
  queyras: {
    id: 'queyras',
    n: 'Queyras',
    bbox: [44.58, 6.62, 44.88, 7.06],
    braId: 17,
    braSlug: 'alpes-du-sud/queyras',
    c: [44.73, 6.83],
  },
  mercantour: {
    id: 'mercantour',
    n: 'Mercantour',
    bbox: [44.00, 6.85, 44.35, 7.55],
    braId: 23,
    braSlug: 'alpes-du-sud/mercantour',
    c: [44.11, 7.36],
  },
  // Pyrénées
  pyrenees_centrales: {
    id: 'pyrenees_centrales',
    n: 'Pyrénées Centrales',
    bbox: [42.65, -0.25, 43.00, 0.60],
    braId: 67,
    braSlug: 'pyrenees/haute-bigorre',
    c: [42.80, 0.14],
  },
  pyrenees_orientales: {
    id: 'pyrenees_orientales',
    n: 'Pyrénées-Orientales',
    bbox: [42.38, 1.85, 42.68, 2.60],
    braId: 73,
    braSlug: 'pyrenees/canigou',
    c: [42.54, 2.22],
  },
  // Massif Central
  massif_central: {
    id: 'massif_central',
    n: 'Massif Central',
    bbox: [45.05, 2.55, 45.85, 3.10],
    braId: 0,
    braSlug: '',
    c: [45.52, 2.82],
  },
  // Vosges
  vosges: {
    id: 'vosges',
    n: 'Vosges',
    bbox: [47.82, 6.80, 48.20, 7.22],
    braId: 0,
    braSlug: '',
    c: [48.01, 7.05],
  },
  // Jura
  jura: {
    id: 'jura',
    n: 'Jura',
    bbox: [46.20, 5.75, 46.72, 6.20],
    braId: 0,
    braSlug: '',
    c: [46.42, 5.96],
  },
  // Corse
  corse: {
    id: 'corse',
    n: 'Corse',
    bbox: [41.72, 8.75, 42.48, 9.32],
    braId: 40,
    braSlug: 'corse/cinto-rotondo',
    c: [42.12, 9.06],
  },
};

export const FRANCE_VIEW: { view: LL; zoom: number } = {
  view: [45.8, 3.2],
  zoom: 6,
};

export const MASSIF_LIST = Object.values(MASSIFS);

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const CACHE_PREFIX = 'peak:c:';
const OFFLINE_KEY = 'peak:offline_trips_v1';

/** Returns fresh cached data, otherwise fetches and stores; falls back to stale cache when offline. */
export async function cached<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  forceRefresh = false
): Promise<CachedResult<T>> {
  let old: { data: T; ts: number } | null = null;
  try {
    const raw = await AsyncStorage.getItem(CACHE_PREFIX + key);
    if (raw) old = JSON.parse(raw);
  } catch {}

  if (!forceRefresh && old && Date.now() - old.ts < ttlMs) {
    return { ...old, stale: false };
  }

  try {
    const data = await fetcher();
    const record = { data, ts: Date.now() };
    AsyncStorage.setItem(CACHE_PREFIX + key, JSON.stringify(record)).catch(() => {});
    return { ...record, stale: false };
  } catch {
    return old ? { ...old, stale: true } : null;
  }
}

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = 20000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

async function queryOverpass(query: string, timeoutMs = 28000): Promise<any> {
  let lastErr: unknown;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query),
        },
        timeoutMs
      );
      return await res.json();
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr ?? new Error('Overpass indisponible');
}

function parseOverpassHikes(
  elements: any[],
  massifKey: string,
  massifLabel: string,
  bbox?: [number, number, number, number]
): Hike[] {
  const seen = new Set<string>();
  const out: Hike[] = [];

  for (const el of elements ?? []) {
    const center = el.center ?? (el.lat && el.lon ? { lat: el.lat, lon: el.lon } : null);
    const tags = el.tags ?? {};
    const name: string = tags.name || tags.ref || '';
    if (!center || !name) continue;

    // Exclude mega multi-hundred-km GR relations whose center falls outside the massif
    if (bbox) {
      const [s, w, n, e] = bbox;
      if (center.lat < s || center.lat > n || center.lon < w || center.lon > e) continue;
    }

    const dedupeKey = `${el.type}:${el.id}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const isVia = tags.highway === 'via_ferrata' || tags.route === 'via_ferrata';
    const sac: string = tags.sac_scale ?? '';
    const isAlpi =
      sac.includes('alpine_hiking') ||
      sac.includes('difficult_alpine') ||
      tags.route === 'mountaineering';
    const act: Act = isVia ? 'via' : isAlpi ? 'alpi' : 'rando';

    out.push({
      id: `osm:${el.type}:${el.id}`,
      osmId: el.id,
      osmType: el.type === 'way' ? 'way' : 'relation',
      m: massifKey,
      mLabel: massifLabel,
      n: name,
      a: act,
      lat: center.lat,
      lon: center.lon,
      sac,
      network: tags.network,
      ref: tags.ref,
      d: difficultyFromSac(sac, act),
    });
  }

  return out;
}

/**
 * Real hiking trails for a massif:
 * Always includes curated flagship real hikes immediately + merges live OSM Overpass trails.
 */
export async function fetchHikesByMassif(
  massifKey: string,
  forceRefresh = false
): Promise<CachedResult<Hike[]>> {
  const massif = MASSIFS[massifKey];
  if (!massif) return null;
  const curated = getCuratedHikesByMassif(massifKey);
  const [s, w, n, e] = massif.bbox;

  const osmRes = await cached<Hike[]>(
    `hikes_v2:${massifKey}`,
    7 * 864e5,
    async () => {
      const q = `
[out:json][timeout:20];
(
  relation["route"="hiking"]["name"]["network"~"^(lwn|rwn)$"](${s},${w},${n},${e});
  way["highway"="via_ferrata"]["name"](${s},${w},${n},${e});
);
out center tags 25;`;
      const json = await queryOverpass(q, 22000);
      return parseOverpassHikes(json.elements, massifKey, massif.n, massif.bbox);
    },
    forceRefresh
  );

  const osmHikes = osmRes?.data ?? [];
  const merged: Hike[] = [...curated];
  const existingNames = new Set(curated.map((h) => h.n.toLowerCase()));
  for (const h of osmHikes) {
    if (!existingNames.has(h.n.toLowerCase())) {
      merged.push(h);
    }
  }

  return {
    data: merged,
    ts: osmRes?.ts ?? Date.now(),
    stale: osmRes ? osmRes.stale : false,
  };
}

/** Real marked hiking trails & via ferrata around any GPS coordinate (e.g., user location or searched place). */
export function fetchHikesAround(
  lat: number,
  lon: number,
  label = 'Autour de moi',
  radiusM = 12000
): Promise<CachedResult<Hike[]>> {
  const key = `around:${lat.toFixed(2)},${lon.toFixed(2)}:${radiusM}`;
  return cached<Hike[]>(key, 3 * 864e5, async () => {
    const q = `
[out:json][timeout:25];
(
  relation["route"="hiking"]["name"](around:${radiusM},${lat.toFixed(5)},${lon.toFixed(5)});
  way["highway"="via_ferrata"]["name"](around:${radiusM},${lat.toFixed(5)},${lon.toFixed(5)});
);
out center tags 45;`;
    const json = await queryOverpass(q, 30000);
    return parseOverpassHikes(json.elements, 'around', label);
  });
}

/** Computes elevation profile, D+, D-, max slope, and aspect from ordered polyline segments using Open-Meteo Elevation. */
export async function buildDetailFromSegments(segments: LL[][]): Promise<HikeDetail> {
  const validSegments = segments.filter((seg) => seg.length >= 2);
  if (!validSegments.length) throw new Error('Géométrie vide');

  // Compute total distance & flatten ordered points for profile
  let totalKm = 0;
  const flatPts: LL[] = [];
  const flatCumKm: number[] = [];

  for (const seg of validSegments) {
    for (let i = 0; i < seg.length; i++) {
      if (i > 0) {
        const d = haversineKm(seg[i - 1], seg[i]);
        if (d < 2) totalKm += d;
      }
      flatPts.push(seg[i]);
      flatCumKm.push(totalKm);
    }
  }

  // Sample up to 90 evenly spaced points for Open-Meteo Elevation (limit 100 per call)
  const sampleCount = Math.min(90, flatPts.length);
  const sampleIndices = Array.from({ length: sampleCount }, (_, i) =>
    Math.round((i * (flatPts.length - 1)) / Math.max(1, sampleCount - 1))
  );
  const sampledCoords = sampleIndices.map((i) => flatPts[i]);
  const sampledDist = sampleIndices.map((i) => +flatCumKm[i].toFixed(2));

  let prof: number[] = [];
  try {
    const lats = sampledCoords.map((p) => p[0].toFixed(4)).join(',');
    const lons = sampledCoords.map((p) => p[1].toFixed(4)).join(',');
    const res = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lons}`,
      undefined,
      15000
    );
    const json = await res.json();
    const raw: number[] = json.elevation ?? [];
    if (raw.length === sampledCoords.length) {
      // Smooth slight DEM jitter with 3-point moving average
      prof = raw.map((v, i) =>
        Math.round(
          (raw[Math.max(0, i - 1)] + v + raw[Math.min(raw.length - 1, i + 1)]) / 3
        )
      );
    }
  } catch {
    // Fallback to zeroed profile if elevation service fails temporarily
  }

  if (!prof.length) {
    prof = sampledCoords.map(() => 0);
  }

  let dp = 0;
  let dm = 0;
  let maxSlope = 0;
  for (let i = 1; i < prof.length; i++) {
    const dh = prof[i] - prof[i - 1];
    const ddM = (sampledDist[i] - sampledDist[i - 1]) * 1000;
    if (dh > 0) dp += dh;
    else dm += Math.abs(dh);
    if (ddM > 25) {
      const slopeDeg = (Math.atan(Math.abs(dh) / ddM) * 180) / Math.PI;
      if (slopeDeg > maxSlope) maxSlope = slopeDeg;
    }
  }

  const minAlt = Math.min(...prof);
  const maxAlt = Math.max(...prof);
  const expo = computeDominantAspect(sampledCoords, prof);

  // Downsample segments for smooth Leaflet rendering while keeping fidelity
  const displaySegments = validSegments.map((seg) => downsamplePolyline(seg, 220));

  return {
    km: +totalKm.toFixed(1),
    dp: Math.round(dp),
    dm: Math.round(dm),
    a0: minAlt,
    a1: maxAlt,
    p: Math.round(Math.min(maxSlope, 65)),
    expo,
    segments: displaySegments,
    coords: sampledCoords,
    prof,
    profDist: sampledDist,
  };
}

/** Real trail geometry (IGN BD TOPO® for curated hikes, or OSM Overpass) + elevation profile (Open-Meteo). */
export function fetchHikeDetail(hike: Hike): Promise<CachedResult<HikeDetail>> {
  if (hike.isCurated && hike.endLat != null && hike.endLon != null) {
    return cached<HikeDetail>(`detail:${hike.id}`, 30 * 864e5, async () => {
      try {
        // Compute real round-trip pedestrian trail via IGN BD TOPO® (trailhead -> summit)
        return await computePedestrianRoute([
          [hike.lat, hike.lon],
          [hike.endLat!, hike.endLon!],
        ]);
      } catch {
        // Fallback direct mountain profile line if routing service is temporarily unreachable
        const steps = 16;
        const pts: LL[] = Array.from({ length: steps + 1 }, (_, i) => [
          hike.lat + ((hike.endLat! - hike.lat) * i) / steps,
          hike.lon + ((hike.endLon! - hike.lon) * i) / steps,
        ]);
        return buildDetailFromSegments([pts]);
      }
    });
  }

  if (!hike.osmId) return Promise.resolve(null);

  return cached<HikeDetail>(`detail:${hike.id}`, 30 * 864e5, async () => {
    const isWay = hike.osmType === 'way';
    const q = isWay
      ? `[out:json][timeout:25];way(${hike.osmId});out geom;`
      : `[out:json][timeout:25];relation(${hike.osmId});out geom;`;
    const json = await queryOverpass(q, 30000);
    const el = json.elements?.[0];
    if (!el) throw new Error('Itinéraire introuvable sur OSM');

    let rawWays: LL[][] = [];
    if (isWay && Array.isArray(el.geometry)) {
      rawWays = [el.geometry.map((g: any) => [g.lat, g.lon] as LL)];
    } else if (Array.isArray(el.members)) {
      rawWays = el.members
        .filter((m: any) => m.type === 'way' && Array.isArray(m.geometry) && m.geometry.length >= 2)
        .map((m: any) => m.geometry.map((g: any) => [g.lat, g.lon] as LL));
    }

    const segments = chainWays(rawWays, 0.25);
    return buildDetailFromSegments(segments);
  });
}

/** Fetches real elevation (in meters) at any single GPS coordinate tapped on the map. */
export async function fetchPointElevation(lat: number, lon: number): Promise<number | null> {
  try {
    const res = await fetchWithTimeout(
      `https://api.open-meteo.com/v1/elevation?latitude=${lat.toFixed(5)}&longitude=${lon.toFixed(5)}`,
      undefined,
      8000
    );
    const json = await res.json();
    const val = json.elevation?.[0];
    return typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : null;
  } catch {
    return null;
  }
}

/**
 * Computes a real pedestrian/hiking route between 2+ waypoints using:
 * 1) IGN Géoplateforme BD TOPO® pedestrian router (free, no key, French hiking trails)
 * 2) Automatic fallback to OSRM pedestrian router (worldwide)
 */
export async function computePedestrianRoute(waypoints: LL[]): Promise<HikeDetail> {
  if (waypoints.length < 2) throw new Error('Il faut au moins 2 points');

  const start = waypoints[0];
  const end = waypoints[waypoints.length - 1];
  const intermediates = waypoints.slice(1, -1);

  let routeCoords: LL[] | null = null;

  // 1) Try IGN Géoplateforme (BD TOPO pedestrian)
  try {
    const params = new URLSearchParams({
      resource: 'bdtopo-osrm',
      start: `${start[1].toFixed(6)},${start[0].toFixed(6)}`,
      end: `${end[1].toFixed(6)},${end[0].toFixed(6)}`,
      profile: 'pedestrian',
      geometryFormat: 'geojson',
    });
    if (intermediates.length > 0) {
      params.set(
        'intermediates',
        intermediates.map((p) => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join('|')
      );
    }
    const res = await fetchWithTimeout(
      `https://data.geopf.fr/navigation/itineraire?${params.toString()}`,
      undefined,
      15000
    );
    const json = await res.json();
    const geom = json.geometry;
    if (geom?.type === 'LineString' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
      routeCoords = geom.coordinates.map((c: number[]) => [c[1], c[0]] as LL);
    }
  } catch {
    // Fall through to OSRM foot router
  }

  // 2) Fallback: OSRM foot router
  if (!routeCoords) {
    const coordStr = waypoints.map((p) => `${p[1].toFixed(6)},${p[0].toFixed(6)}`).join(';');
    const res = await fetchWithTimeout(
      `https://routing.openstreetmap.de/routed-foot/route/v1/foot/${coordStr}?overview=full&geometries=geojson`,
      undefined,
      15000
    );
    const json = await res.json();
    const coords = json.routes?.[0]?.geometry?.coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      routeCoords = coords.map((c: number[]) => [c[1], c[0]] as LL);
    }
  }

  if (!routeCoords || routeCoords.length < 2) {
    throw new Error('Impossible de calculer un itinéraire piéton entre ces points');
  }

  return buildDetailFromSegments([routeCoords]);
}

/** Searches places, summits, cols, refuges & villages via IGN Geocoding with Nominatim fallback. */
export async function searchPlaces(query: string): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  // 1) IGN Géoplateforme geocoding (covers French peaks, cols, huts, villages)
  try {
    const res = await fetchWithTimeout(
      `https://data.geopf.fr/geocodage/search?q=${encodeURIComponent(q)}&limit=6&index=poi,address`,
      undefined,
      10000
    );
    const json = await res.json();
    const features = json.features ?? [];
    if (features.length > 0) {
      return features
        .filter((f: any) => Array.isArray(f.geometry?.coordinates))
        .map((f: any, idx: number) => {
          const props = f.properties ?? {};
          const [lon, lat] = f.geometry.coordinates;
          const name = props.toponym || props.name || props.label || q;
          const sub = [props.category?.join?.(', ') || props.type, props.city || props.context]
            .filter(Boolean)
            .join(' · ');
          return {
            id: `ign:${idx}:${lat.toFixed(4)}:${lon.toFixed(4)}`,
            name,
            subtitle: sub || 'France',
            lat,
            lon,
          };
        });
    }
  } catch {
    // Fall through to Nominatim
  }

  // 2) Fallback: OpenStreetMap Nominatim
  try {
    const res = await fetchWithTimeout(
      `https://nominatim.openstreetmap.org/search?format=json&limit=6&q=${encodeURIComponent(q)}`,
      { headers: { 'Accept-Language': 'fr' } },
      10000
    );
    const json = await res.json();
    if (Array.isArray(json)) {
      return json.map((item: any) => ({
        id: `nom:${item.place_id}`,
        name: item.name || item.display_name.split(',')[0],
        subtitle: item.display_name,
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
      }));
    }
  } catch {}

  return [];
}

function wmoDescription(code: number): { label: string; icon: string } {
  if (code === 0) return { label: 'Ciel dégagé', icon: '☀️' };
  if (code <= 2) return { label: 'Partiellement nuageux', icon: '⛅' };
  if (code === 3) return { label: 'Couvert', icon: '☁️' };
  if (code === 45 || code === 48) return { label: 'Brouillard / givre', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { label: 'Bruine', icon: '🌦️' };
  if (code >= 61 && code <= 67) return { label: 'Pluie', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { label: 'Neige', icon: '❄️' };
  if (code >= 80 && code <= 82) return { label: 'Averses de pluie', icon: '🌧️' };
  if (code >= 85 && code <= 86) return { label: 'Averses de neige', icon: '🌨️' };
  if (code >= 95) return { label: 'Orage', icon: '⛈️' };
  return { label: 'Conditions variables', icon: '🌤️' };
}

/** Real mountain weather at summit altitude (Open-Meteo, free & keyless). */
export function fetchWeather(
  lat: number,
  lon: number,
  altitude: number,
  cacheId: string,
  forceRefresh = false
): Promise<CachedResult<Wx>> {
  const safeAlt = Math.max(0, Math.round(altitude || 1500));
  return cached<Wx>(
    `wx:${cacheId}`,
    2 * 36e5,
    async () => {
      const url =
        `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
        `&elevation=${safeAlt}` +
        `&current=temperature_2m,apparent_temperature,wind_speed_10m,wind_gusts_10m,weather_code` +
        `&hourly=freezing_level_height,cape,precipitation&forecast_days=1&timezone=auto`;
      const res = await fetchWithTimeout(url, undefined, 15000);
      const j = await res.json();
      const cape: number[] = j.hourly?.cape ?? [];
      const fl: number[] = j.hourly?.freezing_level_height ?? [];
      const precip: number[] = j.hourly?.precipitation ?? [];
      const code: number = j.current?.weather_code ?? 0;
      const desc = wmoDescription(code);

      const maxCape = Math.max(0, ...cape.slice(9, 20));
      const totalPrecip = precip.slice(6, 20).reduce((acc, v) => acc + (v || 0), 0);
      const isoVal = fl.length ? Math.round(fl[12] ?? fl[0]) : null;

      return {
        t: Math.round(j.current?.temperature_2m ?? 0),
        feelsLike: Math.round(j.current?.apparent_temperature ?? j.current?.temperature_2m ?? 0),
        vent: Math.round(j.current?.wind_speed_10m ?? 0),
        rafales: Math.round(j.current?.wind_gusts_10m ?? j.current?.wind_speed_10m ?? 0),
        iso: isoVal,
        orage: maxCape > 500 || code >= 95,
        precipMm: +totalPrecip.toFixed(1),
        weatherCode: code,
        label: desc.label,
        icon: desc.icon,
        alt: safeAlt,
      };
    },
    forceRefresh
  );
}

/** Real Météo-France Avalanche Bulletin (BRA) when user configures a free API key / token. */
export function fetchBra(massifKey: string, apiKey: string): Promise<CachedResult<Bra>> {
  const massif = MASSIFS[massifKey];
  const cleanKey = apiKey.trim();
  if (!massif || !massif.braId || !cleanKey) return Promise.resolve(null);

  return cached<Bra>(`bra:${massifKey}`, 6 * 36e5, async () => {
    const headers: Record<string, string> = cleanKey.toLowerCase().startsWith('bearer ')
      ? { Authorization: cleanKey, accept: '*/*' }
      : { apikey: cleanKey, accept: '*/*' };

    const res = await fetchWithTimeout(
      `https://public-api.meteofrance.fr/public/DPBRA/v1/massif/BRA?id-massif=${massif.braId}&format=xml`,
      { headers },
      15000
    );
    const xml = await res.text();
    const m = /MASSIF="([^"]+)"/.exec(xml);
    const n = /RISQUEMAXI="(\d)"/.exec(xml);
    const d = /DATEBULLETIN="([^"]+)"/.exec(xml);
    if (!m || !n) throw new Error('Format BRA invalide');
    return {
      niv: Math.max(1, Math.min(5, +n[1])),
      date: d ? d[1] : '',
      massifName: m[1],
    };
  });
}

/** Returns official Météo-France web URL for a massif's avalanche bulletin. */
export function getOfficialBraUrl(massifKey: string): string {
  const m = MASSIFS[massifKey];
  if (!m || !m.braSlug) return 'https://meteofrance.com/meteo-montagne';
  return `https://meteofrance.com/meteo-montagne/${m.braSlug}/risques-avalanche`;
}

/* ---------- Offline Saved Trips ---------- */

export async function loadOfflineTrips(): Promise<SavedOfflineTrip[]> {
  try {
    const raw = await AsyncStorage.getItem(OFFLINE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveOfflineTrip(trip: SavedOfflineTrip): Promise<SavedOfflineTrip[]> {
  const existing = await loadOfflineTrips();
  const filtered = existing.filter((t) => t.hike.id !== trip.hike.id);
  const next = [trip, ...filtered].slice(0, 50);
  await AsyncStorage.setItem(OFFLINE_KEY, JSON.stringify(next));
  return next;
}

export async function removeOfflineTrip(hikeId: string): Promise<SavedOfflineTrip[]> {
  const existing = await loadOfflineTrips();
  const next = existing.filter((t) => t.hike.id !== hikeId);
  await AsyncStorage.setItem(OFFLINE_KEY, JSON.stringify(next));
  return next;
}

export async function clearApiCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const toDelete = keys.filter((k) => k.startsWith(CACHE_PREFIX));
  if (toDelete.length) await AsyncStorage.multiRemove(toDelete);
}
