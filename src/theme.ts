import { Platform } from 'react-native';

export const THEME = {
  bg: '#F5F7F6',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F4F2',
  border: '#E2E8E5',
  borderStrong: '#CBD5D0',

  primary: '#14532D',      // Deep alpine forest green
  primaryMid: '#15803D',   // Crisp action green
  primarySoft: '#ECFDF5',  // Subtle mint surface
  primarySoftBorder: '#A7F3D0',

  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',

  warnBg: '#FEF9C3',
  warnBorder: '#FDE047',
  warnText: '#854D0E',

  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  dangerBorder: '#FECACA',
  dangerText: '#991B1B',

  infoBg: '#EFF6FF',
  infoBorder: '#BFDBFE',
  infoText: '#1E40AF',
};

export const RISK_STYLES: Record<number, { bg: string; fg: string; dot: string }> = {
  1: { bg: '#DCFCE7', fg: '#166534', dot: '#22C55E' },
  2: { bg: '#FEF9C3', fg: '#854D0E', dot: '#EAB308' },
  3: { bg: '#FFEDD5', fg: '#9A3412', dot: '#F97316' },
  4: { bg: '#FEE2E2', fg: '#991B1B', dot: '#EF4444' },
  5: { bg: '#7F1D1D', fg: '#FFFFFF', dot: '#991B1B' },
};

export const MASSIF_THEMES: Record<string, { bg: string; accent: string; tagline: string }> = {
  chartreuse: { bg: '#E6F4EC', accent: '#166534', tagline: 'Falaises & forêts calcaires' },
  belledonne: { bg: '#E8F0F8', accent: '#1E40AF', tagline: 'Lacs alpins & crêtes sauvages' },
  vanoise: { bg: '#EDF2F7', accent: '#334155', tagline: 'Glaciers & parc national' },
  vercors: { bg: '#F3F0E6', accent: '#854D0E', tagline: 'Hauts plateaux & grands espaces' },
  montblanc: { bg: '#EEF2FF', accent: '#3730A3', tagline: 'Haute montagne & panoramas' },
  oisans: { bg: '#F5ECE8', accent: '#9A3412', tagline: 'Sommets sauvages des Écrins' },
  aravis: { bg: '#E6F3F2', accent: '#115E59', tagline: 'Combes & arêtes panoramiques' },
  bauges: { bg: '#ECF4E8', accent: '#3F6212', tagline: 'Alpages & géoparc savoyard' },
  chablais: { bg: '#E7F3FA', accent: '#0369A1', tagline: 'Entre Léman & sommets' },
  queyras: { bg: '#FEF3E6', accent: '#B45309', tagline: 'Soleil, mélèzes & 3000 m' },
  mercantour: { bg: '#FDF2EC', accent: '#C2410C', tagline: 'Alpes du Sud & vallées ensoleillées' },
  pyrenees_centrales: { bg: '#F3ECFA', accent: '#6B21A8', tagline: 'Cirques glaciaires & lacs' },
  pyrenees_orientales: { bg: '#FCEEEB', accent: '#B91C1C', tagline: 'Canigó & hauts plateaux' },
  massif_central: { bg: '#EFECE6', accent: '#57534E', tagline: 'Volcans d’Auvergne & crêtes' },
  vosges: { bg: '#E6F2EC', accent: '#14532D', tagline: 'Ballons, lacs & forêts' },
  jura: { bg: '#EBF4F0', accent: '#0F766E', tagline: 'Crêtes, combes & cascades' },
  corse: { bg: '#FFF1E8', accent: '#C2410C', tagline: 'Aiguilles granitiques & GR20' },
};

export const SHADOW = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
  },
  android: {
    elevation: 2,
  },
  default: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
  },
});

export const SHADOW_LG = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
  },
  android: {
    elevation: 6,
  },
  default: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
  },
});
