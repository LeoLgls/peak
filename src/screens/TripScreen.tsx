import React, { useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { getOfficialBraUrl } from '../api';
import { ElevationProfile } from '../components/ElevationProfile';
import { Banner, Btn, RiskChip, SegmentedTabs, StatItem, ui } from '../components/UI';
import {
  AL,
  computeRisk,
  estimateHours,
  formatAge,
  formatDuration,
  formatElapsed,
} from '../geo';
import MapWeb, { MapData, MapUserPayload } from '../MapWeb';
import { RecordingState } from '../hooks/useLiveLocation';
import { SHADOW, THEME } from '../theme';
import {
  Bra,
  CachedResult,
  Hike,
  HikeDetail,
  LiveLocation,
  Profile,
  Season,
  Wx,
} from '../types';

const CHK: Record<string, string[]> = {
  base: [
    'Eau (1,5 L min) et nourriture énergétique',
    'Itinéraire sauvegardé hors-ligne + carte papier',
    'Téléphone chargé à 100 % + batterie externe',
    'Lampe frontale (piles vérifiées)',
    'Couverture de survie et trousse de secours',
    'Vêtements chauds et veste imperméable/coupe-vent',
    'Itinéraire et heure de retour communiqués à un proche',
  ],
  hiver: [
    'DVA (piles vérifiées), pelle métallique et sonde',
    'Gants chauds + paire de rechange',
    'Masque / lunettes cat. 3-4 et crème solaire',
  ],
  ete: ['Crème solaire, lunettes et casquette', 'Réserve d’eau supplémentaire'],
  rando: [],
  via: ['Casque normé', 'Baudrier et longe absorbeur d’énergie', 'Gants mitaines'],
  alpi: ['Casque normé montagne', 'Corde, baudrier, assurage', 'Crampons et piolet adaptés'],
};

type SubTab = 'overview' | 'weather' | 'gear' | 'share';

type Props = {
  isWide: boolean;
  hike: Hike | null;
  profile: Profile | null;
  season: Season;
  setSeason: (s: Season) => void;
  detailRes: CachedResult<HikeDetail>;
  detailLoading: boolean;
  wxRes: CachedResult<Wx>;
  wxLoading: boolean;
  braRes: CachedResult<Bra>;
  onRefreshWeather: () => void;
  chk: Record<string, boolean>;
  onToggleCheck: (k: string) => void;
  retTime: string;
  setRetTime: (v: string) => void;
  isSavedOffline: boolean;
  onSaveOffline: () => void;
  onExportGpx: () => void;
  onExportGeoJson: () => void;
  onGoDiscover: () => void;
  onOpenOnMap: () => void;
  onGoSos: () => void;
  onOpenFeedback: () => void;
  mapData: MapData;
  userPayload: MapUserPayload;
  gpsLocation: LiveLocation | null;
  recording: RecordingState;
  elapsedMs: number;
  trackStats: { km: number; dp: number };
  trackLength: number;
  liveProjection: { distanceM: number; progress: number; remainingKm: number } | null;
  onStartRecording: () => void;
  onPauseRecording: () => void;
  onResetRecording: () => void;
};

export function TripScreen(props: Props) {
  const {
    isWide,
    hike,
    profile,
    season,
    setSeason,
    detailRes,
    detailLoading,
    wxRes,
    wxLoading,
    braRes,
    onRefreshWeather,
    chk,
    onToggleCheck,
    retTime,
    setRetTime,
    isSavedOffline,
    onSaveOffline,
    onExportGpx,
    onExportGeoJson,
    onGoDiscover,
    onOpenOnMap,
    onGoSos,
    onOpenFeedback,
    mapData,
    userPayload,
    gpsLocation,
    recording,
    elapsedMs,
    trackStats,
    trackLength,
    liveProjection,
    onStartRecording,
    onPauseRecording,
    onResetRecording,
  } = props;

  const [subTab, setSubTab] = useState<SubTab>('overview');

  if (!hike) {
    return (
      <View style={[s.emptyWrap, isWide && s.containerWide]}>
        <View style={s.emptyCard}>
          <Text style={{ fontSize: 40, marginBottom: 10 }}>🥾</Text>
          <Text style={ui.h2}>Aucune sortie sélectionnée</Text>
          <Text style={[ui.mut, { textAlign: 'center', marginTop: 6, maxWidth: 360 }]}>
            Choisissez un itinéraire depuis l’accueil ou touchez un parcours sur la carte pour accéder à sa fiche complète et au suivi GPS.
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
            <Btn compact t="Explorer les massifs" onPress={onGoDiscover} />
            <Btn compact variant="soft" t="🗺️ Ouvrir la carte" onPress={onOpenOnMap} />
          </View>
        </View>
      </View>
    );
  }

  const det = detailRes?.data ?? null;
  const wx = wxRes?.data ?? null;
  const bra = braRes?.data ?? null;
  const risk = computeRisk(hike, season, profile, det, wx, bra);
  const isOffRoute = liveProjection !== null && liveProjection.distanceM > 80;

  const gearItems = [...CHK.base, ...CHK[season], ...CHK[hike.a]];
  const gearKey = (item: string) => `${season}:${hike.a}:${item}`;
  const gearDone = gearItems.filter((item) => chk[gearKey(item)]).length;
  const gearPct = Math.round((gearDone / Math.max(1, gearItems.length)) * 100);

  const speedKmh =
    gpsLocation?.speed != null && gpsLocation.speed > 0
      ? (gpsLocation.speed * 3.6).toFixed(1)
      : '0.0';

  return (
    <ScrollView
      contentContainerStyle={[s.container, isWide && s.containerWide]}
      showsVerticalScrollIndicator={false}
    >
      {/* Clean Breadcrumb Bar */}
      <View style={s.breadcrumbRow}>
        <Pressable onPress={onGoDiscover} style={s.crumbBtn}>
          <Text style={s.crumbText}>← Découvrir</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={onOpenOnMap} style={s.crumbBtn}>
            <Text style={s.crumbText}>🗺️ Carte</Text>
          </Pressable>
          <Pressable onPress={onGoSos} style={[s.crumbBtn, { borderColor: THEME.dangerBorder, backgroundColor: THEME.dangerBg }]}>
            <Text style={[s.crumbText, { color: THEME.dangerText }]}>🆘 SOS</Text>
          </Pressable>
        </View>
      </View>

      {/* Hero Header Card */}
      <View style={s.heroCard}>
        <View style={ui.row}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primaryMid, textTransform: 'uppercase' }}>
              {hike.mLabel} · {AL[hike.a]}
            </Text>
            <Text style={[ui.h1, { fontSize: 22, marginTop: 2 }]}>{hike.n}</Text>
          </View>
          <RiskChip n={risk.n} />
        </View>

        {/* Key Stats Strip */}
        {detailLoading ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 }}>
            <ActivityIndicator size="small" color={THEME.primary} />
            <Text style={ui.mut}>Calcul du tracé et du profil altimétrique…</Text>
          </View>
        ) : det ? (
          <View style={s.statsRow}>
            <StatItem value={`${det.km} km`} label="Distance" />
            <View style={s.statDivider} />
            <StatItem value={formatDuration(estimateHours(det.km, det.dp))} label="Durée est." />
            <View style={s.statDivider} />
            <StatItem value={`+${det.dp} m`} label="Dénivelé" />
            <View style={s.statDivider} />
            <StatItem value={`${det.a1} m`} label="Sommet" />
          </View>
        ) : null}

        {/* Primary CTA Row */}
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          {recording !== 'active' ? (
            <Btn
              compact
              t={recording === 'paused' ? '▶ Reprendre' : '▶ Démarrer le suivi GPS'}
              style={{ flex: 1 }}
              onPress={onStartRecording}
            />
          ) : (
            <Btn
              compact
              variant="soft"
              t="⏸ Pause"
              style={{ flex: 1 }}
              onPress={onPauseRecording}
            />
          )}
          {recording !== 'idle' && (
            <Btn compact variant="danger" t="⏹ Arrêter" onPress={onResetRecording} />
          )}
          <Btn
            compact
            variant={isSavedOffline ? 'soft' : 'outline'}
            t={isSavedOffline ? '✓ Enregistré' : '💾 Enregistrer'}
            disabled={!det}
            onPress={onSaveOffline}
          />
          <Btn
            compact
            variant="outline"
            t={season === 'hiver' ? '❄️ Hiver' : '☀️ Été'}
            onPress={() => setSeason(season === 'hiver' ? 'ete' : 'hiver')}
          />
          <Btn compact variant="outline" t="🗺️ Grande carte" onPress={onOpenOnMap} />
        </View>
      </View>

      {/* Off-Route Alert */}
      {isOffRoute && (
        <Banner tone="danger">
          ⚠️ Hors itinéraire : vous êtes à {liveProjection!.distanceM} m du tracé prévu. Ouvrez la carte pour vous repositionner.
        </Banner>
      )}

      {/* Progressive Disclosure Sub-Navigation */}
      <View style={{ marginVertical: 10 }}>
        <SegmentedTabs
          value={subTab}
          onChange={setSubTab}
          items={[
            { key: 'overview', label: 'Aperçu' },
            { key: 'weather', label: 'Météo & Risques' },
            { key: 'gear', label: `Matériel (${gearDone}/${gearItems.length})` },
            { key: 'share', label: 'Partage' },
          ]}
        />
      </View>

      {/* SUB-TAB 1: APERÇU (Live HUD + Map Preview + Elevation Profile) */}
      {subTab === 'overview' && (
        <View>
          {(recording !== 'idle' || trackLength > 0 || gpsLocation) && (
            <View style={[ui.card, recording === 'active' && { borderColor: THEME.danger }]}>
              <View style={ui.row}>
                <Text style={ui.cardTitle}>
                  {recording === 'active'
                    ? '🔴 Suivi GPS en direct'
                    : recording === 'paused'
                      ? '⏸ Suivi en pause'
                      : '📍 Position GPS active'}
                </Text>
                {(recording !== 'idle' || trackLength > 0) && (
                  <Pressable onPress={onResetRecording}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.danger }}>
                      ⏹ Arrêter la sortie
                    </Text>
                  </Pressable>
                )}
              </View>
              <View style={[s.statsRow, { marginTop: 12 }]}>
                <StatItem value={formatElapsed(elapsedMs)} label="Chrono" />
                <StatItem value={`${trackStats.km} km`} label="Parcourus" />
                <StatItem value={`+${trackStats.dp} m`} label="D+ réel" />
                <StatItem
                  value={gpsLocation?.altitude != null ? `${Math.round(gpsLocation.altitude)} m` : '—'}
                  label="Altitude"
                />
                <StatItem value={speedKmh} label="km/h" />
              </View>
              {liveProjection && (
                <Text style={[ui.mut, { marginTop: 10, textAlign: 'center' }]}>
                  Écart au tracé : {liveProjection.distanceM} m · Restant : {liveProjection.remainingKm} km ({Math.round(liveProjection.progress * 100)} %)
                </Text>
              )}
              {recording === 'paused' && trackLength >= 3 && (
                <Btn
                  compact
                  variant="soft"
                  style={{ marginTop: 12 }}
                  t="💬 Sortie terminée ? Donner mon retour terrain"
                  onPress={onOpenFeedback}
                />
              )}
            </View>
          )}

          {/* Clean Map Preview */}
          <View style={[ui.card, { padding: 0, overflow: 'hidden' }]}>
            <MapWeb data={mapData} user={userPayload} height={260} style={{ borderRadius: 0 }} />
            <Pressable style={s.mapFooterLink} onPress={onOpenOnMap}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: THEME.primary }}>
                Ouvrir dans l’onglet Carte interactive →
              </Text>
            </Pressable>
          </View>

          {/* Elevation Profile */}
          <View style={ui.card}>
            <View style={ui.row}>
              <Text style={ui.cardTitle}>Profil altimétrique</Text>
              {det && (
                <Text style={{ fontSize: 12, color: THEME.textMuted, fontWeight: '600' }}>
                  Pente max {det.p}° · Expo {det.expo}
                </Text>
              )}
            </View>
            <View style={{ marginTop: 10 }}>
              {det ? (
                <>
                  <ElevationProfile
                    prof={det.prof}
                    profDist={det.profDist}
                    km={det.km}
                    progressRatio={liveProjection?.progress ?? null}
                  />
                  <Text style={[ui.mut, { marginTop: 6 }]}>
                    Départ {det.a0} m → Sommet {det.a1} m · D+ {det.dp} m / D- {det.dm} m
                  </Text>
                </>
              ) : (
                <ActivityIndicator size="small" color={THEME.primary} />
              )}
            </View>
          </View>
        </View>
      )}

      {/* SUB-TAB 2: MÉTÉO & RISQUES */}
      {subTab === 'weather' && (
        <View>
          <View style={ui.card}>
            <View style={ui.row}>
              <Text style={ui.cardTitle}>Météo au sommet (Open-Meteo)</Text>
              <Pressable onPress={onRefreshWeather}>
                <Text style={{ fontSize: 13, fontWeight: '700', color: THEME.primary }}>
                  {wxLoading ? '…' : 'Actualiser'}
                </Text>
              </Pressable>
            </View>

            {wx ? (
              <View style={{ marginTop: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={{ fontSize: 38 }}>{wx.icon}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 22, fontWeight: '800', color: THEME.text }}>
                      {wx.t} °C{' '}
                      <Text style={{ fontSize: 14, fontWeight: '500', color: THEME.textSecondary }}>
                        (ressenti {wx.feelsLike} °C)
                      </Text>
                    </Text>
                    <Text style={ui.mut}>
                      {wx.label} · à {wx.alt} m d’altitude
                    </Text>
                  </View>
                </View>

                <View style={[s.statsRow, { marginTop: 14 }]}>
                  <StatItem value={`${wx.vent} km/h`} label="Vent moyen" />
                  <StatItem value={`${wx.rafales} km/h`} label="Rafales" />
                  <StatItem value={wx.iso !== null ? `${wx.iso} m` : '—'} label="Iso 0 °C" />
                  <StatItem value={`${wx.precipMm} mm`} label="Pluie / Neige" />
                </View>

                {wx.orage && (
                  <Banner tone="danger">
                    ⛈️ Risque d’orage détecté aujourd’hui : partez tôt et évitez crêtes et sommets exposés.
                  </Banner>
                )}

                <Text style={[ui.mut, { marginTop: 10, fontSize: 12 }]}>
                  {wxRes?.stale ? '⚠️ Mode hors-ligne · ' : ''}Mise à jour {wxRes ? formatAge(wxRes.ts) : ''}
                </Text>
              </View>
            ) : (
              <Text style={[ui.mut, { marginTop: 8 }]}>Météo indisponible hors connexion.</Text>
            )}
          </View>

          <View style={ui.card}>
            <View style={ui.row}>
              <Text style={ui.cardTitle}>Analyse des risques</Text>
              <RiskChip n={risk.n} />
            </View>
            <View style={{ marginTop: 10, gap: 6 }}>
              {risk.reasons.map((r, i) => (
                <Text key={i} style={{ color: THEME.text, fontSize: 14, lineHeight: 20 }}>
                  • {r}
                </Text>
              ))}
            </View>
            {season === 'hiver' && (
              <Btn
                variant="soft"
                compact
                style={{ marginTop: 14 }}
                t="Consulter le Bulletin Avalanche officiel (Météo-France) ↗"
                onPress={() => Linking.openURL(getOfficialBraUrl(hike.m))}
              />
            )}
          </View>
        </View>
      )}

      {/* SUB-TAB 3: MATÉRIEL */}
      {subTab === 'gear' && (
        <View style={ui.card}>
          <View style={ui.row}>
            <Text style={ui.cardTitle}>Checklist ({season === 'hiver' ? 'Hiver' : 'Été'})</Text>
            <Text style={{ fontWeight: '700', color: THEME.primary, fontSize: 13 }}>{gearPct} %</Text>
          </View>
          <View style={s.progressTrack}>
            <View style={[s.progressFill, { width: `${gearPct}%` }]} />
          </View>

          <View style={{ marginTop: 8 }}>
            {gearItems.map((item) => {
              const checked = !!chk[gearKey(item)];
              return (
                <Pressable
                  key={item}
                  style={s.gearRow}
                  onPress={() => onToggleCheck(gearKey(item))}
                >
                  <View style={[s.checkbox, checked && s.checkboxOn]}>
                    {checked && <Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>✓</Text>}
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      fontSize: 14,
                      color: checked ? THEME.textMuted : THEME.text,
                      textDecorationLine: checked ? 'line-through' : 'none',
                    }}
                  >
                    {item}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* SUB-TAB 4: HORS-LIGNE, GPX & PARTAGE */}
      {subTab === 'share' && (
        <View>
          <View style={ui.card}>
            <Text style={ui.cardTitle}>Enregistrer & Exporter le tracé</Text>
            <Text style={[ui.mut, { marginTop: 4 }]}>
              Nommez et sauvegardez ce parcours localement dans « Mes parcours » (hors-ligne), ou exportez-le au format GPX ou GeoJSON.
            </Text>
            <Btn
              compact
              variant={isSavedOffline ? 'soft' : 'primary'}
              style={{ marginTop: 12 }}
              t={isSavedOffline ? '✓ Enregistré (Renommer / Modifier)' : '💾 Enregistrer dans Mes parcours'}
              disabled={!det}
              onPress={onSaveOffline}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <Btn
                compact
                variant="outline"
                t="📤 Format GPX"
                style={{ flex: 1 }}
                disabled={!det}
                onPress={onExportGpx}
              />
              <Btn
                compact
                variant="outline"
                t="🌐 Format GeoJSON"
                style={{ flex: 1 }}
                disabled={!det}
                onPress={onExportGeoJson}
              />
            </View>
          </View>

          <View style={ui.card}>
            <Text style={ui.cardTitle}>Prévenir un proche</Text>
            <Text style={[ui.mut, { marginTop: 4 }]}>
              Partage votre itinéraire, l’heure de retour prévue et votre position GPS actuelle.
            </Text>
            <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Heure de retour prévue (hh:mm)</Text>
            <TextInput style={ui.input} value={retTime} onChangeText={setRetTime} />
            <Btn
              style={{ marginTop: 12 }}
              t="📲 Partager à un proche"
              onPress={() => {
                const gpsPart = gpsLocation
                  ? `\nPosition : ${gpsLocation.lat.toFixed(5)}, ${gpsLocation.lon.toFixed(5)}\nCarte : https://www.openstreetmap.org/?mlat=${gpsLocation.lat.toFixed(5)}&mlon=${gpsLocation.lon.toFixed(5)}#map=15/${gpsLocation.lat.toFixed(5)}/${gpsLocation.lon.toFixed(5)}`
                  : `\nDépart : https://www.openstreetmap.org/?mlat=${hike.lat.toFixed(5)}&mlon=${hike.lon.toFixed(5)}#map=14/${hike.lat.toFixed(5)}/${hike.lon.toFixed(5)}`;
                Share.share({
                  message: `Je pars faire : ${hike.n} (${hike.mLabel}).\nRetour prévu à ${retTime}.${gpsPart}\nSans nouvelles 2 h après, appelle le 112.`,
                });
              }}
            />
            <Btn
              variant="outline"
              style={{ marginTop: 10 }}
              t="💬 Donner mon avis Beta sur cette sortie"
              onPress={onOpenFeedback}
            />
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 42,
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
  },
  containerWide: {
    paddingHorizontal: 28,
    paddingTop: 22,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  emptyCard: {
    backgroundColor: THEME.surface,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 28,
    alignItems: 'center',
    width: '100%',
    maxWidth: 460,
    ...SHADOW,
  },
  breadcrumbRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  crumbBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  crumbText: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.text,
  },
  heroCard: {
    backgroundColor: THEME.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
    ...SHADOW,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: THEME.border,
  },
  mapFooterLink: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: THEME.primarySoft,
    alignItems: 'center',
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    backgroundColor: THEME.surfaceAlt,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 6,
  },
  progressFill: {
    height: '100%',
    backgroundColor: THEME.primaryMid,
    borderRadius: 99,
  },
  gearRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
});
