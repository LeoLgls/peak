export type Act = 'rando' | 'via' | 'alpi';
export type Season = 'ete' | 'hiver';
export type LL = [number, number]; // [lat, lon]

export type Profile = {
  nom: string;
  n: 1 | 2 | 3; // 1=Débutant, 2=Intermédiaire, 3=Confirmé
  a: Act;
  h: 'non' | 'parf' | 'reg';
  braApiKey?: string;
};

export type Massif = {
  id: string;
  n: string;
  bbox: [number, number, number, number]; // [south, west, north, east]
  braId: number;
  braSlug: string;
  c: LL;
};

export type Hike = {
  id: string; // e.g. "curated:chamechaude", "osm:relation:12345" or "custom:17000000"
  osmId?: number;
  osmType?: 'relation' | 'way';
  m: string; // massif key or 'custom'
  mLabel: string;
  n: string;
  a: Act;
  lat: number;
  lon: number;
  endLat?: number;
  endLon?: number;
  summary?: string;
  sac: string;
  network?: string;
  ref?: string;
  d: 1 | 2 | 3; // 1=Facile, 2=Soutenue, 3=Engagée
  isCustom?: boolean;
  isCurated?: boolean;
};

export type BasemapId = 'ign' | 'topo' | 'satellite' | 'osm';

export type HikeDetail = {
  km: number;
  dp: number; // D+ in meters
  dm: number; // D- in meters
  a0: number; // start/min altitude
  a1: number; // max altitude
  p: number; // max slope in degrees
  expo: string; // dominant aspect
  segments: LL[][]; // clean multi-segment polylines (no fake jump lines)
  coords: LL[]; // flattened ordered sample points matching prof
  prof: number[]; // elevation profile (meters)
  profDist: number[]; // cumulative distance (km) matching prof
};

export type Wx = {
  t: number; // °C
  feelsLike: number;
  vent: number; // km/h
  rafales: number; // km/h
  iso: number | null; // freezing level m
  orage: boolean;
  precipMm: number;
  weatherCode: number;
  label: string;
  icon: string;
  alt: number;
};

export type Bra = {
  niv: number; // 1..5
  date: string;
  massifName: string;
};

export type PlaceResult = {
  id: string;
  name: string;
  subtitle: string;
  lat: number;
  lon: number;
};

export type LiveLocation = {
  lat: number;
  lon: number;
  altitude: number | null;
  accuracy: number | null;
  speed: number | null; // m/s
  heading: number | null; // degrees 0..360
  timestamp: number;
};

export type TrackPoint = {
  lat: number;
  lon: number;
  alt: number | null;
  ts: number;
};

export type CachedResult<T> = {
  data: T;
  ts: number;
  stale: boolean;
} | null;

export type SavedTripKind = 'custom' | 'recorded' | 'offline';

export type SavedOfflineTrip = {
  hike: Hike;
  detail: HikeDetail;
  kind?: SavedTripKind;
  notes?: string;
  recordedDurationMs?: number;
  recordedTrack?: TrackPoint[];
  wx?: { data: Wx; ts: number };
  bra?: { data: Bra; ts: number };
  savedAt: number;
};
