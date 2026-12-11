import { Act, Bra, Hike, HikeDetail, LL, Profile, Season, TrackPoint, Wx } from './types';

export const NV = ['', 'Débutant', 'Intermédiaire', 'Confirmé'] as const;
export const DF = ['', 'Facile', 'Soutenue', 'Engagée'] as const;
export const AL: Record<Act, string> = {
  rando: 'Randonnée',
  via: 'Via ferrata',
  alpi: 'Alpinisme',
};
export const LB = ['', 'Faible', 'Limité', 'Marqué', 'Fort', 'Très fort'] as const;
export const RC = ['', '#8fd19e', '#ffe066', '#ffb55c', '#ff7b72', '#c0392b'] as const;

export const COLORS = {
  bg: '#f4f7f5',
  card: '#ffffff',
  line: '#d6e2dc',
  acc: '#246b53',
  accDark: '#194d3b',
  soft: '#e4f1eb',
  mut: '#5b6d65',
  fg: '#172620',
  warn: '#fff3d1',
  warnText: '#6b4e00',
  danger: '#fde8e8',
  dangerText: '#9b1c1c',
  info: '#e6f0fa',
  infoText: '#1e429f',
};

/** Haversine distance in kilometers between two [lat, lon] points. */
export function haversineKm(a: LL, b: LL): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLon = (b[1] - a[1]) * rad;
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(x)));
}

/**
 * Chains unordered OSM ways into contiguous polyline segments so disconnected
 * branches never draw ugly straight lines across the map.
 */
export function chainWays(rawWays: LL[][], maxGapKm = 0.25): LL[][] {
  const ways = rawWays.filter((w) => w.length >= 2);
  if (!ways.length) return [];

  const remaining = ways.map((w) => [...w]);
  const segments: LL[][] = [];

  while (remaining.length > 0) {
    let current = remaining.shift()!;
    let extended = true;

    while (extended && remaining.length > 0) {
      extended = false;
      const start = current[0];
      const end = current[current.length - 1];
      let bestIdx = -1;
      let bestDist = maxGapKm;
      let mode: 'end-start' | 'end-end' | 'start-end' | 'start-start' = 'end-start';

      for (let i = 0; i < remaining.length; i++) {
        const w = remaining[i];
        const ws = w[0];
        const we = w[w.length - 1];

        const d1 = haversineKm(end, ws);
        if (d1 < bestDist) {
          bestDist = d1;
          bestIdx = i;
          mode = 'end-start';
        }
        const d2 = haversineKm(end, we);
        if (d2 < bestDist) {
          bestDist = d2;
          bestIdx = i;
          mode = 'end-end';
        }
        const d3 = haversineKm(start, we);
        if (d3 < bestDist) {
          bestDist = d3;
          bestIdx = i;
          mode = 'start-end';
        }
        const d4 = haversineKm(start, ws);
        if (d4 < bestDist) {
          bestDist = d4;
          bestIdx = i;
          mode = 'start-start';
        }
      }

      if (bestIdx !== -1) {
        const next = remaining.splice(bestIdx, 1)[0];
        if (mode === 'end-start') {
          current = [...current, ...next.slice(1)];
        } else if (mode === 'end-end') {
          current = [...current, ...next.slice(0, -1).reverse()];
        } else if (mode === 'start-end') {
          current = [...next.slice(0, -1), ...current];
        } else {
          current = [...next.slice(1).reverse(), ...current];
        }
        extended = true;
      }
    }
    segments.push(current);
  }

  // Sort segments by length descending so primary itinerary comes first
  segments.sort((a, b) => b.length - a.length);
  return segments;
}

/** Downsamples a polyline while preserving start and end points. */
export function downsamplePolyline(pts: LL[], maxPoints: number): LL[] {
  if (pts.length <= maxPoints) return pts;
  const out: LL[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.round((i * (pts.length - 1)) / (maxPoints - 1));
    out.push(pts[idx]);
  }
  return out;
}

/** Computes dominant compass aspect (Nord, Nord-Est, etc.) from climb segments. */
export function computeDominantAspect(coords: LL[], prof: number[]): string {
  if (coords.length < 2 || prof.length !== coords.length) return 'Variable';
  let sumSin = 0;
  let sumCos = 0;
  for (let i = 1; i < coords.length; i++) {
    const dh = prof[i] - prof[i - 1];
    if (Math.abs(dh) < 5) continue;
    // Aspect points downhill
    const from = dh > 0 ? coords[i] : coords[i - 1];
    const to = dh > 0 ? coords[i - 1] : coords[i];
    const dLon = ((to[1] - from[1]) * Math.PI) / 180;
    const lat1 = (from[0] * Math.PI) / 180;
    const lat2 = (to[0] * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos(lat2);
    const x =
      Math.cos(lat1) * Math.sin(lat2) -
      Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
    const brng = Math.atan2(y, x);
    sumSin += Math.sin(brng) * Math.abs(dh);
    sumCos += Math.cos(brng) * Math.abs(dh);
  }
  if (sumSin === 0 && sumCos === 0) return 'Variable';
  const deg = ((Math.atan2(sumSin, sumCos) * 180) / Math.PI + 360) % 360;
  const dirs = ['Nord', 'Nord-Est', 'Est', 'Sud-Est', 'Sud', 'Sud-Ouest', 'Ouest', 'Nord-Ouest'];
  return dirs[Math.round(deg / 45) % 8];
}

/** Hiking duration estimate in hours (DIN 33466 / mountain walking pace). */
export function estimateHours(km: number, dp: number): number {
  const horizontal = km / 4;
  const vertical = dp / 300;
  return Math.max(horizontal, vertical) + Math.min(horizontal, vertical) / 2;
}

export function formatDuration(hours: number): string {
  if (!Number.isFinite(hours) || hours <= 0) return '—';
  let h = Math.floor(hours);
  let m = Math.round((hours - h) * 12) * 5;
  if (m === 60) {
    h++;
    m = 0;
  }
  if (h === 0 && m === 0) m = 5;
  return `${h} h ${m < 10 ? '0' : ''}${m}`;
}

export function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => (n < 10 ? '0' + n : String(n));
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Converts OSM sac_scale tag to Peak difficulty 1..3 & activity. */
export function difficultyFromSac(sac: string, act: Act): 1 | 2 | 3 {
  if (act === 'alpi') return 3;
  if (act === 'via') return 3;
  const s = sac.toLowerCase();
  if (s.includes('alpine') || s.includes('demanding_mountain') || s.includes('t4') || s.includes('t5') || s.includes('t6')) {
    return 3;
  }
  if (s.includes('mountain') || s.includes('t2') || s.includes('t3')) {
    return 2;
  }
  if (s.includes('hiking') || s.includes('t1')) {
    return 1;
  }
  return 2;
}

/** Refines difficulty once real elevation gain & slope are known. */
export function difficultyFromDetail(base: 1 | 2 | 3, detail?: HikeDetail | null): 1 | 2 | 3 {
  if (!detail) return base;
  if (detail.dp >= 1100 || detail.p >= 35 || detail.km >= 18) return 3;
  if (detail.dp >= 500 || detail.p >= 25 || detail.km >= 10) return Math.max(base, 2) as 1 | 2 | 3;
  return base;
}

/** Computes personalized mountain risk score (1..5) using real data. */
export function computeRisk(
  hike: Hike,
  season: Season,
  profile: Profile | null,
  detail?: HikeDetail | null,
  wx?: Wx | null,
  bra?: Bra | null
): { n: number; reasons: string[] } {
  const reasons: string[] = [];
  const level = profile ? profile.n : 2;
  const effDiff = difficultyFromDetail(hike.d, detail);
  let n: number;

  if (season === 'hiver') {
    if (bra) {
      n = bra.niv;
      reasons.push(`Bulletin avalanche (BRA) : risque ${bra.niv}/5 (${bra.massifName})`);
    } else {
      n = 3;
      reasons.push('Bulletin avalanche (BRA) non chargé : vérifiez le bulletin officiel Météo-France');
    }

    if (detail) {
      if (detail.p >= 30) {
        n++;
        reasons.push(`Pente max ${detail.p}° : terrain avalancheux (> 30°)`);
        if (profile && profile.h === 'non') {
          n++;
          reasons.push('Terrain raide avec expérience hivernale limitée');
        }
      } else if (detail.p < 25) {
        n = Math.max(1, n - 1);
        reasons.push(`Pente max ${detail.p}° : terrain modéré (< 25°)`);
      } else {
        reasons.push(`Pente max ${detail.p}°`);
      }
    } else {
      reasons.push('Profil de pente en cours de calcul');
    }

    if (hike.a === 'via') {
      n++;
      reasons.push('Via ferrata en hiver : verglas, câbles enfouis et chutes de pierres');
    }
  } else {
    n = effDiff;
    reasons.push(`Difficulté estimée : ${DF[effDiff].toLowerCase()}`);
    if (detail && detail.dp >= 1000) {
      reasons.push(`Fort dénivelé positif (+${detail.dp} m)`);
    }
  }

  if (wx) {
    if (wx.orage) {
      n++;
      reasons.push('Risque d’orage prévu : partez tôt et évitez crêtes et sommets');
    }
    if (wx.rafales >= 60 || wx.vent >= 45) {
      n++;
      reasons.push(`Vent fort en altitude (${wx.vent} km/h, rafales ${wx.rafales} km/h)`);
    }
    if (wx.precipMm >= 5) {
      reasons.push(`Précipitations prévues (${wx.precipMm.toFixed(1)} mm) : terrain glissant`);
    }
    if (season === 'ete' && detail && wx.iso !== null && wx.iso < detail.a1 - 100) {
      reasons.push(`Isotherme 0 °C (${wx.iso} m) sous le sommet (${detail.a1} m) : risque de neige/verglas`);
    }
  }

  if (effDiff > level) {
    n++;
    reasons.push(`Au-dessus de votre niveau (${NV[level].toLowerCase()})`);
  }

  return { n: Math.max(1, Math.min(5, n)), reasons };
}

/**
 * Projects a GPS point onto the route's sampled coordinates to compute:
 * - minimum distance from route in meters
 * - index along the route & progress ratio (0..1)
 * - remaining distance in km
 */
export function projectPointOnRoute(
  pos: LL,
  detail: HikeDetail
): { distanceM: number; nearestIndex: number; progress: number; remainingKm: number } {
  if (!detail.coords.length) {
    return { distanceM: 0, nearestIndex: 0, progress: 0, remainingKm: detail.km };
  }
  let bestDistKm = Infinity;
  let bestIdx = 0;
  for (let i = 0; i < detail.coords.length; i++) {
    const d = haversineKm(pos, detail.coords[i]);
    if (d < bestDistKm) {
      bestDistKm = d;
      bestIdx = i;
    }
  }
  const coveredKm = detail.profDist[bestIdx] ?? (bestIdx / Math.max(1, detail.coords.length - 1)) * detail.km;
  const remainingKm = Math.max(0, detail.km - coveredKm);
  const progress = detail.km > 0 ? Math.min(1, coveredKm / detail.km) : 0;
  return {
    distanceM: Math.round(bestDistKm * 1000),
    nearestIndex: bestIdx,
    progress,
    remainingKm: +remainingKm.toFixed(2),
  };
}

/** Computes stats from a recorded live GPS track. */
export function computeTrackStats(track: TrackPoint[]): { km: number; dp: number } {
  if (track.length < 2) return { km: 0, dp: 0 };
  let km = 0;
  let dp = 0;
  let lastAlt: number | null = track[0].alt;

  for (let i = 1; i < track.length; i++) {
    const prev = track[i - 1];
    const curr = track[i];
    const d = haversineKm([prev.lat, prev.lon], [curr.lat, curr.lon]);
    if (d < 0.5) km += d;
    if (curr.alt !== null && lastAlt !== null) {
      const dh = curr.alt - lastAlt;
      // Noise threshold 4m for GPS altitude jitter
      if (dh >= 4) {
        dp += dh;
        lastAlt = curr.alt;
      } else if (dh <= -4) {
        lastAlt = curr.alt;
      }
    } else if (curr.alt !== null) {
      lastAlt = curr.alt;
    }
  }
  return { km: +km.toFixed(2), dp: Math.round(dp) };
}

/** Formats decimal degrees to DMS for mountain rescue (PGHM/112). */
export function formatDMS(deg: number, isLat: boolean): string {
  const dir = isLat ? (deg >= 0 ? 'N' : 'S') : deg >= 0 ? 'E' : 'O';
  const abs = Math.abs(deg);
  const d = Math.floor(abs);
  const mFloat = (abs - d) * 60;
  const m = Math.floor(mFloat);
  const s = ((mFloat - m) * 60).toFixed(1);
  return `${d}°${m}'${s}"${dir}`;
}

/** Generates a standard GPX 1.1 XML string for export/sharing. */
export function generateGpx(name: string, segments: LL[][], track?: TrackPoint[]): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Peak Mountain App" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${esc(name)}</name><time>${new Date().toISOString()}</time></metadata>`,
  ];

  if (segments.length) {
    lines.push(`  <trk><name>${esc(name)}</name>`);
    for (const seg of segments) {
      lines.push('    <trkseg>');
      for (const [lat, lon] of seg) {
        lines.push(`      <trkpt lat="${lat.toFixed(6)}" lon="${lon.toFixed(6)}"></trkpt>`);
      }
      lines.push('    </trkseg>');
    }
    lines.push('  </trk>');
  }

  if (track && track.length > 1) {
    lines.push('  <trk><name>Trace GPS enregistrée</name><trkseg>');
    for (const pt of track) {
      const ele = pt.alt !== null ? `<ele>${Math.round(pt.alt)}</ele>` : '';
      lines.push(
        `    <trkpt lat="${pt.lat.toFixed(6)}" lon="${pt.lon.toFixed(6)}">${ele}<time>${new Date(pt.ts).toISOString()}</time></trkpt>`
      );
    }
    lines.push('  </trkseg></trk>');
  }

  lines.push('</gpx>');
  return lines.join('\n');
}

/** Generates a standard RFC 7946 GeoJSON FeatureCollection for GIS / IGN / uMap / web sharing. */
export function generateGeoJson(
  name: string,
  segments: LL[][],
  meta?: { km?: number; dp?: number; a0?: number; a1?: number; notes?: string },
  track?: TrackPoint[]
): string {
  const features: any[] = [];

  if (segments.length) {
    const isMulti = segments.length > 1;
    features.push({
      type: 'Feature',
      properties: {
        name,
        source: 'Peak',
        exportedAt: new Date().toISOString(),
        distance_km: meta?.km ?? null,
        elevation_gain_m: meta?.dp ?? null,
        min_alt_m: meta?.a0 ?? null,
        max_alt_m: meta?.a1 ?? null,
        notes: meta?.notes ?? '',
      },
      geometry: isMulti
        ? {
            type: 'MultiLineString',
            coordinates: segments.map((seg) => seg.map(([lat, lon]) => [+lon.toFixed(6), +lat.toFixed(6)])),
          }
        : {
            type: 'LineString',
            coordinates: segments[0].map(([lat, lon]) => [+lon.toFixed(6), +lat.toFixed(6)]),
          },
    });
  }

  if (track && track.length > 1) {
    features.push({
      type: 'Feature',
      properties: {
        name: `${name} — Trace GPS`,
        type: 'recorded_gps_track',
      },
      geometry: {
        type: 'LineString',
        coordinates: track.map((pt) =>
          pt.alt != null
            ? [+pt.lon.toFixed(6), +pt.lat.toFixed(6), Math.round(pt.alt)]
            : [+pt.lon.toFixed(6), +pt.lat.toFixed(6)]
        ),
      },
    });
  }

  return JSON.stringify({ type: 'FeatureCollection', features }, null, 2);
}

export function formatAge(ts: number): string {
  const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
  if (mins < 2) return 'à l’instant';
  if (mins < 60) return `il y a ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `il y a ${hrs} h`;
  const days = Math.round(hrs / 24);
  return `il y a ${days} j`;
}
