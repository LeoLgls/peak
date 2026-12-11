import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Polyline } from 'react-native-svg';
import { MASSIF_LIST } from '../api';
import { Banner, Btn, Dropdown, Pill, RiskChip, SheetModal, ui } from '../components/UI';
import { AL, computeRisk, estimateHours, formatDuration, formatElapsed } from '../geo';
import { RecordingState } from '../hooks/useLiveLocation';
import MapWeb, { MapData, MapUserPayload } from '../MapWeb';
import { SHADOW, SHADOW_LG, THEME } from '../theme';
import {
  BasemapId,
  Bra,
  CachedResult,
  Hike,
  HikeDetail,
  LL,
  PlaceResult,
  Profile,
  Season,
  Wx,
} from '../types';

export type TappedPointInfo = {
  lat: number;
  lon: number;
  alt: number | null;
  loadingAlt: boolean;
};

type Props = {
  isWide: boolean;
  profile: Profile | null;
  season: Season;
  setSeason: (s: Season) => void;
  massifKey: string;
  onSelectMassif: (k: string) => void;
  onGlobalView: () => void;
  onAroundMe: () => void;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  placeResults: PlaceResult[];
  searchingPlaces: boolean;
  onPlaceSearch: () => void;
  onPickPlace: (p: PlaceResult) => void;
  hikes: Hike[];
  hikesLoading: boolean;
  hikesLabel: string;
  selectedHike: Hike | null;
  activeHike: Hike | null;
  recording: RecordingState;
  elapsedMs: number;
  trackStats: { km: number; dp: number };
  liveProjection: { distanceM: number; progress: number; remainingKm: number } | null;
  onPauseRecording: () => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onSelectHike: (h: Hike | null) => void;
  onOpenTrip: (h: Hike) => void;
  onSaveHikePrompt: (h: Hike) => void;
  isHikeSaved: (id: string) => boolean;
  detailsMap: Record<string, CachedResult<HikeDetail>>;
  detailLoadingId: string | null;
  wxMap: Record<string, CachedResult<Wx>>;
  braMap: Record<string, CachedResult<Bra>>;
  mapData: MapData;
  userPayload: MapUserPayload;
  basemap: BasemapId;
  setBasemap: (b: BasemapId) => void;
  gpsWatching: boolean;
  gpsError: string | null;
  onCenterOnMe: () => void;
  followMe: boolean;
  rotateWithHeading: boolean;
  onCycleGpsMode: () => void;
  onResetNorth: () => void;
  showSlopes: boolean;
  setShowSlopes: (v: boolean) => void;
  showTrails: boolean;
  setShowTrails: (v: boolean) => void;
  routeMode: boolean;
  setRouteMode: (v: boolean) => void;
  waypoints: LL[];
  setWaypoints: (w: LL[]) => void;
  onMapClick: (lat: number, lon: number) => void;
  onAddMyPosWaypoint: () => void;
  onComputeRoute: () => void;
  routingBusy: boolean;
  routingError: string | null;
  tappedPoint: TappedPointInfo | null;
  onClearTappedPoint: () => void;
  onRouteToTappedPoint: () => void;
  onSearchAroundTappedPoint: () => void;
  onStartRouteFromTappedPoint: () => void;
};

const BASEMAPS: { id: BasemapId; label: string; desc: string }[] = [
  { id: 'ign', label: 'Plan IGN v2', desc: 'Carte officielle de randonnée en France' },
  { id: 'topo', label: 'Topo Relief', desc: 'Courbes de niveau & ombrage du relief' },
  { id: 'satellite', label: 'Satellite IGN', desc: 'Photos aériennes haute résolution' },
  { id: 'osm', label: 'OpenStreetMap', desc: 'Carte routière et chemins communautaires' },
];

export function MapScreen(props: Props) {
  const {
    isWide,
    profile,
    season,
    setSeason,
    massifKey,
    onSelectMassif,
    onGlobalView,
    onAroundMe,
    searchQuery,
    setSearchQuery,
    placeResults,
    searchingPlaces,
    onPlaceSearch,
    onPickPlace,
    hikes,
    hikesLoading,
    hikesLabel,
    selectedHike,
    activeHike,
    recording,
    elapsedMs,
    trackStats,
    liveProjection,
    onPauseRecording,
    onStartRecording,
    onStopRecording,
    onSelectHike,
    onOpenTrip,
    onSaveHikePrompt,
    isHikeSaved,
    detailsMap,
    detailLoadingId,
    wxMap,
    braMap,
    mapData,
    userPayload,
    basemap,
    setBasemap,
    gpsWatching,
    gpsError,
    onCenterOnMe,
    followMe,
    rotateWithHeading,
    onCycleGpsMode,
    onResetNorth,
    showSlopes,
    setShowSlopes,
    showTrails,
    setShowTrails,
    routeMode,
    setRouteMode,
    waypoints,
    setWaypoints,
    onMapClick,
    onAddMyPosWaypoint,
    onComputeRoute,
    routingBusy,
    routingError,
    tappedPoint,
    onClearTappedPoint,
    onRouteToTappedPoint,
    onSearchAroundTappedPoint,
    onStartRouteFromTappedPoint,
  } = props;

  const [layersOpen, setLayersOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [carouselExpanded, setCarouselExpanded] = useState(true);

  const selectedDetail = selectedHike ? detailsMap[selectedHike.id]?.data ?? null : null;
  const selectedWx = selectedHike ? wxMap[selectedHike.id]?.data ?? null : null;
  const selectedBra = selectedHike ? braMap[selectedHike.m]?.data ?? null : null;
  const selectedRisk = selectedHike
    ? computeRisk(selectedHike, season, profile, selectedDetail, selectedWx, selectedBra)
    : null;

  const renderSearchBar = () => (
    <View style={s.floatSearch}>
      <Text style={{ fontSize: 15 }}>🔍</Text>
      <TextInput
        style={s.floatInput}
        placeholder="Sommet, refuge, massif ou lieu…"
        placeholderTextColor={THEME.textMuted}
        value={searchQuery}
        onChangeText={setSearchQuery}
        onSubmitEditing={onPlaceSearch}
        returnKeyType="search"
      />
      {searchingPlaces ? (
        <ActivityIndicator size="small" color={THEME.primary} />
      ) : searchQuery.trim().length >= 2 ? (
        <Pressable style={s.goPill} onPress={onPlaceSearch}>
          <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>OK</Text>
        </Pressable>
      ) : null}
    </View>
  );

  const renderPlaceDropdown = () =>
    placeResults.length > 0 ? (
      <View style={s.placeMenu}>
        {placeResults.map((p) => (
          <Pressable key={p.id} style={s.placeRow} onPress={() => onPickPlace(p)}>
            <Text style={{ fontWeight: '600', color: THEME.text, fontSize: 13 }}>📍 {p.name}</Text>
            <Text style={{ fontSize: 11, color: THEME.textMuted }} numberOfLines={1}>
              {p.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>
    ) : null;

  return (
    <View style={[s.root, isWide && s.rootWide]}>
      {/* Desktop / Wide Web Left Sidebar */}
      {isWide && (
        <View style={s.sidebar}>
          {renderSearchBar()}
          {renderPlaceDropdown()}

          <View style={{ flexDirection: 'row', gap: 6, marginTop: 10 }}>
            <Btn compact variant="soft" t="🎯 Autour de moi" style={{ flex: 1 }} onPress={onAroundMe} />
            <Btn
              compact
              variant={routeMode ? 'primary' : 'outline'}
              t={routeMode ? '✕ Quitter tracé' : '✏️ Tracer A→B'}
              style={{ flex: 1 }}
              onPress={() => {
                onClearTappedPoint();
                setRouteMode(!routeMode);
                setWaypoints([]);
              }}
            />
          </View>

          <Dropdown
            label="Zone / Massif"
            value={massifKey}
            onChange={(k) => (k === 'all' ? onGlobalView() : onSelectMassif(k))}
            options={[
              ['all', '🌍 France entière (Vue globale)'],
              ...MASSIF_LIST.map((m) => [m.id, m.n] as [string, string]),
            ]}
          />

          <View style={[ui.row, { marginTop: 6, marginBottom: 6 }]}>
            <Text style={s.sideSectionTitle}>
              {hikesLabel} ({hikes.length})
            </Text>
            {hikesLoading && <ActivityIndicator size="small" color={THEME.primary} />}
          </View>

          <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            {hikes.map((h) => {
              const det = detailsMap[h.id]?.data;
              const isSel = selectedHike?.id === h.id;
              const r = computeRisk(h, season, profile, det, wxMap[h.id]?.data, braMap[h.m]?.data);
              return (
                <Pressable
                  key={h.id}
                  style={[s.sideItem, isSel && s.sideItemActive]}
                  onPress={() => onSelectHike(h)}
                >
                  <View style={ui.row}>
                    <Text
                      style={{ fontWeight: '700', color: THEME.text, fontSize: 13, flex: 1 }}
                      numberOfLines={1}
                    >
                      {h.n}
                    </Text>
                    <RiskChip n={r.n} compact />
                  </View>
                  <Text style={{ fontSize: 12, color: THEME.textMuted, marginTop: 3 }} numberOfLines={1}>
                    {AL[h.a]} {det ? `· ${det.km} km · +${det.dp} m` : h.summary ? `· ${h.summary}` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Main Full-Bleed Interactive Map */}
      <View style={s.mapWrap}>
        <MapWeb
          data={mapData}
          user={userPayload}
          style={{ flex: 1, borderRadius: 0 }}
          onPick={(id) => {
            onClearTappedPoint();
            const found = hikes.find((h) => h.id === id) ?? null;
            onSelectHike(found);
          }}
          onMapClick={onMapClick}
          onUserDragged={onResetNorth}
        />

        {/* Mobile Floating Search + Quick Massif Pills */}
        {!isWide && (
          <View style={s.topOverlay} pointerEvents="box-none">
            {renderSearchBar()}
            {renderPlaceDropdown()}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 6, paddingTop: 8 }}
            >
              <Pill
                label="🌍 Vue globale"
                active={massifKey === 'all'}
                onPress={onGlobalView}
                style={s.floatPill}
              />
              {MASSIF_LIST.map((m) => (
                <Pill
                  key={m.id}
                  label={m.n}
                  active={massifKey === m.id && hikesLabel === m.n}
                  onPress={() => onSelectMassif(m.id)}
                  style={s.floatPill}
                />
              ))}
            </ScrollView>

            {gpsError && <Banner tone="warn">{gpsError}</Banner>}
          </View>
        )}

        {/* Active Optional Overlays Inline Mini-Legend (never leaves user wondering what colors mean!) */}
        {(showTrails || showSlopes) && (
          <Pressable
            style={[s.inlineLegend, !isWide && { top: 140 }, isWide && { top: 44 }]}
            onPress={() => setLegendOpen(true)}
          >
            {showTrails && (
              <Text style={s.inlineLegendText}>
                Sentiers : 🔴 GR · 🔵 GRP · 🟡 PR (calque informatif)
              </Text>
            )}
            {showSlopes && (
              <Text style={s.inlineLegendText}>
                {'Pentes IGN : 🟡 30° · 🟠 35° · 🔴 40° · 🟣 45°+'}
              </Text>
            )}
          </Pressable>
        )}

        {/* Right Floating Action Buttons (crisp SVG icons + clear 1-word labels) */}
        <View style={[s.rightControls, !isWide && { top: 112 }]} pointerEvents="box-none">
          {/* Dynamic North Compass Rose — shown when map is rotating so you always see North & can tap to reset */}
          {rotateWithHeading && (
            <Pressable
              style={[s.fab, s.northFab]}
              onPress={onResetNorth}
              accessibilityLabel="Remettre le Nord en haut"
            >
              <View
                style={{
                  transform: [{ rotate: `${-(userPayload.heading ?? 0)}deg` }],
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                  <Path d="M12 2 L16 12 L12 10 L8 12 Z" fill="#DC2626" />
                  <Path d="M12 22 L16 12 L12 14 L8 12 Z" fill="#94A3B8" />
                </Svg>
              </View>
              <Text style={[s.fabLabel, { color: '#DC2626' }]}>Nord</Text>
            </Pressable>
          )}

          <Pressable
            style={[s.fab, (gpsWatching || followMe) && s.fabActive]}
            onPress={onCycleGpsMode}
            accessibilityLabel="Ma position GPS et rotation carte"
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              {rotateWithHeading ? (
                <>
                  <Path d="M12 3 L19 20 L12 16 L5 20 Z" fill={THEME.primary} />
                </>
              ) : (
                <>
                  <Circle cx={12} cy={12} r={5} stroke={gpsWatching ? THEME.primary : THEME.text} strokeWidth={2} />
                  <Circle cx={12} cy={12} r={2} fill={gpsWatching ? THEME.primary : THEME.text} />
                  <Line x1={12} y1={2} x2={12} y2={6} stroke={gpsWatching ? THEME.primary : THEME.text} strokeWidth={2} strokeLinecap="round" />
                  <Line x1={12} y1={18} x2={12} y2={22} stroke={gpsWatching ? THEME.primary : THEME.text} strokeWidth={2} strokeLinecap="round" />
                  <Line x1={2} y1={12} x2={6} y2={12} stroke={gpsWatching ? THEME.primary : THEME.text} strokeWidth={2} strokeLinecap="round" />
                  <Line x1={18} y1={12} x2={22} y2={12} stroke={gpsWatching ? THEME.primary : THEME.text} strokeWidth={2} strokeLinecap="round" />
                </>
              )}
            </Svg>
            <Text style={[s.fabLabel, (gpsWatching || followMe) && s.fabLabelActive]}>
              {rotateWithHeading ? 'Cap ↑' : gpsWatching ? 'Centré' : 'GPS'}
            </Text>
          </Pressable>

          <Pressable
            style={[s.fab, (showSlopes || showTrails || basemap !== 'ign') && s.fabActive]}
            onPress={() => setLayersOpen(true)}
            accessibilityLabel="Fonds de carte et calques"
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Polyline points="12 3 3 8 12 13 21 8 12 3" stroke={THEME.text} strokeWidth={2} strokeLinejoin="round" />
              <Polyline points="3 13 12 18 21 13" stroke={THEME.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              <Polyline points="3 17 12 22 21 17" stroke={THEME.text} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
            <Text style={[s.fabLabel, (showSlopes || showTrails || basemap !== 'ign') && s.fabLabelActive]}>
              Calques
            </Text>
          </Pressable>

          <Pressable
            style={s.fab}
            onPress={() => setLegendOpen(true)}
            accessibilityLabel="Légende de la carte"
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Circle cx={12} cy={12} r={9} stroke={THEME.text} strokeWidth={2} />
              <Line x1={12} y1={11} x2={12} y2={16} stroke={THEME.text} strokeWidth={2.2} strokeLinecap="round" />
              <Circle cx={12} cy={7.5} r={1.2} fill={THEME.text} />
            </Svg>
            <Text style={s.fabLabel}>Légende</Text>
          </Pressable>

          {!isWide && (
            <Pressable
              style={[s.fab, routeMode && s.fabActive]}
              onPress={() => {
                onClearTappedPoint();
                setRouteMode(!routeMode);
                setWaypoints([]);
              }}
              accessibilityLabel="Tracer un itinéraire A vers B"
            >
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Circle cx={6} cy={18} r={2.5} stroke={routeMode ? THEME.primary : THEME.text} strokeWidth={2} />
                <Circle cx={18} cy={6} r={2.5} stroke={routeMode ? THEME.primary : THEME.text} strokeWidth={2} />
                <Path d="M8.5 17 C12 17, 10 7, 15.5 7" stroke={routeMode ? THEME.primary : THEME.text} strokeWidth={2} strokeLinecap="round" />
              </Svg>
              <Text style={[s.fabLabel, routeMode && s.fabLabelActive]}>Tracer</Text>
            </Pressable>
          )}
        </View>

        {/* BOTTOM AREA — Exactly ONE contextual panel at a time */}

        {/* 1) Custom Route Planner Bar */}
        {routeMode && (
          <View style={s.bottomCard}>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardHeadTitle}>✏️ Tracer un itinéraire IGN</Text>
                <Text style={s.cardSub}>
                  Touchez la carte pour poser vos points ({waypoints.length} placé{waypoints.length > 1 ? 's' : ''})
                </Text>
              </View>
              <Pressable
                onPress={() => {
                  setRouteMode(false);
                  setWaypoints([]);
                }}
                hitSlop={8}
              >
                <Text style={s.closeX}>✕</Text>
              </Pressable>
            </View>
            {routingError && <Banner tone="danger">{routingError}</Banner>}
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Btn compact variant="outline" t="📍 Ma pos." onPress={onAddMyPosWaypoint} />
              <Btn
                compact
                variant="outline"
                t="↩ Annuler"
                disabled={waypoints.length === 0}
                onPress={() => setWaypoints(waypoints.slice(0, -1))}
              />
              <Btn
                compact
                t="Calculer →"
                style={{ flex: 1 }}
                loading={routingBusy}
                disabled={waypoints.length < 2}
                onPress={onComputeRoute}
              />
            </View>
          </View>
        )}

        {/* 2) Live Navigation HUD on Big Map when an active hike is being recorded/paused (unless previewing another hike) */}
        {!routeMode &&
          activeHike &&
          recording !== 'idle' &&
          (!selectedHike || selectedHike.id === activeHike.id) && (
            <View
              style={[
                s.bottomCard,
                liveProjection && liveProjection.distanceM > 80 && { borderColor: THEME.danger },
              ]}
            >
              <View style={ui.row}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '800',
                      color: recording === 'active' ? THEME.danger : THEME.primary,
                      textTransform: 'uppercase',
                    }}
                  >
                    {recording === 'active' ? '● Navigation GPS en direct' : '⏸ Navigation en pause'}
                  </Text>
                  <Text style={s.cardHeadTitle} numberOfLines={1}>
                    {activeHike.n}
                  </Text>
                </View>
                {liveProjection && liveProjection.distanceM > 80 && (
                  <View style={s.offRoutePill}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>
                      ⚠️ {liveProjection.distanceM} m
                    </Text>
                  </View>
                )}
              </View>

              <View style={s.previewStats}>
                <Text style={s.previewStatText}>⏱ {formatElapsed(elapsedMs)}</Text>
                <Text style={s.previewStatText}>📏 {trackStats.km} km</Text>
                <Text style={s.previewStatText}>⛰ +{trackStats.dp} m</Text>
                {liveProjection && (
                  <Text style={s.previewStatText}>🏁 -{liveProjection.remainingKm} km</Text>
                )}
              </View>

              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                {recording === 'active' ? (
                  <Btn compact variant="soft" t="⏸ Pause" style={{ flex: 1 }} onPress={onPauseRecording} />
                ) : (
                  <Btn compact t="▶ Reprendre" style={{ flex: 1 }} onPress={onStartRecording} />
                )}
                <Btn compact variant="danger" t="⏹ Arrêter" onPress={onStopRecording} />
                <Btn
                  compact
                  variant="outline"
                  t="Fiche →"
                  onPress={() => onOpenTrip(activeHike)}
                />
              </View>
            </View>
          )}

        {/* 2b) Selected Hike Preview Card (when not showing live nav HUD for this same hike) */}
        {!routeMode &&
          selectedHike &&
          !(activeHike && recording !== 'idle' && selectedHike.id === activeHike.id) && (
          <View style={s.bottomCard}>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardHeadTitle} numberOfLines={1}>
                  {selectedHike.n}
                </Text>
                <Text style={s.cardSub} numberOfLines={1}>
                  {selectedHike.mLabel} · {AL[selectedHike.a]}
                  {selectedHike.summary ? ` · ${selectedHike.summary}` : ''}
                </Text>
              </View>
              {selectedRisk && <RiskChip n={selectedRisk.n} compact />}
              <Pressable onPress={() => onSelectHike(null)} hitSlop={8}>
                <Text style={s.closeX}>✕</Text>
              </Pressable>
            </View>

            {detailLoadingId === selectedHike.id ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
                <ActivityIndicator size="small" color={THEME.primary} />
                <Text style={s.cardSub}>Calcul du tracé IGN et du profil altimétrique…</Text>
              </View>
            ) : selectedDetail ? (
              <View style={s.previewStats}>
                <Text style={s.previewStatText}>📏 {selectedDetail.km} km</Text>
                <Text style={s.previewStatText}>
                  ⏱ {formatDuration(estimateHours(selectedDetail.km, selectedDetail.dp))}
                </Text>
                <Text style={s.previewStatText}>⛰ +{selectedDetail.dp} m</Text>
                <Text style={s.previewStatText}>🔺 {selectedDetail.a1} m</Text>
                {selectedWx && (
                  <Text style={s.previewStatText}>
                    {selectedWx.icon} {selectedWx.t}°C
                  </Text>
                )}
              </View>
            ) : null}

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
              {selectedHike.isCustom && !isHikeSaved(selectedHike.id) && (
                <Btn
                  compact
                  variant="outline"
                  t="🗑 Annuler"
                  onPress={() => onSelectHike(null)}
                />
              )}
              <Btn
                compact
                variant={isHikeSaved(selectedHike.id) ? 'soft' : 'outline'}
                t={isHikeSaved(selectedHike.id) ? '✓ Enregistré' : '💾 Enregistrer'}
                disabled={!selectedDetail}
                onPress={() => onSaveHikePrompt(selectedHike)}
              />
              <Btn
                compact
                t="Choisir →"
                style={{ flex: 1 }}
                onPress={() => onOpenTrip(selectedHike)}
              />
            </View>
          </View>
        )}

        {/* 3) Interactive Tap-Anywhere Point Card */}
        {!routeMode && !selectedHike && tappedPoint && (
          <View style={s.bottomCard}>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.cardHeadTitle}>
                  📍 Point sur la carte{' '}
                  {tappedPoint.loadingAlt
                    ? '…'
                    : tappedPoint.alt !== null
                      ? `· ${tappedPoint.alt} m`
                      : ''}
                </Text>
                <Text style={s.cardSub}>
                  {tappedPoint.lat.toFixed(5)}, {tappedPoint.lon.toFixed(5)}
                </Text>
              </View>
              <Pressable onPress={onClearTappedPoint} hitSlop={8}>
                <Text style={s.closeX}>✕</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
              <Btn
                compact
                t="🧭 Itinéraire ici"
                style={{ flex: 1 }}
                loading={routingBusy}
                onPress={onRouteToTappedPoint}
              />
              <Btn
                compact
                variant="soft"
                t="🎯 Randos autour"
                onPress={onSearchAroundTappedPoint}
              />
              <Btn
                compact
                variant="outline"
                t="✏️ Départ ici"
                onPress={onStartRouteFromTappedPoint}
              />
            </View>
          </View>
        )}

        {/* 4) Default Collapsible Bottom Hike Carousel (Mobile) */}
        {!isWide &&
          !routeMode &&
          !selectedHike &&
          !(activeHike && recording !== 'idle') &&
          !tappedPoint &&
          hikes.length > 0 && (
          <View style={s.carouselWrap} pointerEvents="box-none">
            <View style={s.carouselHeaderRow}>
              <Pressable
                style={s.carouselTogglePill}
                onPress={() => setCarouselExpanded((v) => !v)}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.text }}>
                  🥾 {hikes.length} randonnée{hikes.length > 1 ? 's' : ''} · {hikesLabel}{' '}
                  {carouselExpanded ? '▾' : '▴'}
                </Text>
              </Pressable>
            </View>

            {carouselExpanded && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 10, paddingHorizontal: 12, paddingBottom: 10 }}
              >
                {hikes.map((h) => {
                  const det = detailsMap[h.id]?.data;
                  const r = computeRisk(h, season, profile, det, wxMap[h.id]?.data, braMap[h.m]?.data);
                  return (
                    <Pressable
                      key={h.id}
                      style={({ pressed }) => [s.carouselCard, pressed && { opacity: 0.9 }]}
                      onPress={() => onSelectHike(h)}
                    >
                      <View style={ui.row}>
                        <Text
                          style={{ fontSize: 14, fontWeight: '700', color: THEME.text, flex: 1 }}
                          numberOfLines={1}
                        >
                          {h.n}
                        </Text>
                        <RiskChip n={r.n} compact />
                      </View>
                      <Text style={{ fontSize: 12, color: THEME.textMuted, marginTop: 4 }} numberOfLines={1}>
                        {det
                          ? `${det.km} km · +${det.dp} m · ${det.a1} m`
                          : h.summary || `${AL[h.a]} · Touchez pour voir le tracé`}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        )}
      </View>

      {/* SHEET 1: Basemap & Layers Selector */}
      <SheetModal
        visible={layersOpen}
        title="Fonds de carte & Calques"
        onClose={() => setLayersOpen(false)}
      >
        <Text style={ui.fieldLabel}>Fond cartographique</Text>
        <View style={{ gap: 8, marginBottom: 14 }}>
          {BASEMAPS.map((b) => {
            const active = basemap === b.id;
            return (
              <Pressable
                key={b.id}
                style={[s.basemapOption, active && s.basemapOptionActive]}
                onPress={() => setBasemap(b.id)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: active ? THEME.primary : THEME.text, fontSize: 14 }}>
                    {b.label}
                  </Text>
                  <Text style={{ fontSize: 12, color: THEME.textMuted }}>{b.desc}</Text>
                </View>
                {active && <Text style={{ color: THEME.primary, fontWeight: '800' }}>✓</Text>}
              </Pressable>
            );
          })}
        </View>

        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={ui.cardTitle}>{'⛰️ Carte des pentes > 30° (IGN)'}</Text>
            <Text style={ui.mut}>Zones avalancheuses : 🟡 30° · 🟠 35° · 🔴 40° · 🟣 45°+</Text>
          </View>
          <Switch value={showSlopes} onValueChange={setShowSlopes} trackColor={{ true: THEME.primary }} />
        </View>

        <View style={s.switchRow}>
          <View style={{ flex: 1 }}>
            <Text style={ui.cardTitle}>🥾 Calque sentiers balisés (GR / PR)</Text>
            <Text style={ui.mut}>Affiche en surimpression les GR (rouge), GRP (bleu) et PR (jaune)</Text>
          </View>
          <Switch value={showTrails} onValueChange={setShowTrails} trackColor={{ true: THEME.primary }} />
        </View>

        <Dropdown
          label="Saison (adapte le calcul des risques)"
          value={season}
          onChange={(v) => setSeason(v as Season)}
          options={[
            ['ete', '☀️ Été'],
            ['hiver', '❄️ Hiver (neige / avalanche)'],
          ]}
        />

        <Btn style={{ marginTop: 12 }} t="Appliquer" onPress={() => setLayersOpen(false)} />
      </SheetModal>

      {/* SHEET 2: Crystal-Clear Map Legend */}
      <SheetModal
        visible={legendOpen}
        title="Légende & Utilisation de la carte"
        onClose={() => setLegendOpen(false)}
      >
        <Text style={[ui.mut, { marginBottom: 12 }]}>
          Touchez un marqueur rond pour afficher son tracé et l’ouvrir, ou touchez n’importe où sur la carte pour connaître l’altitude et calculer un itinéraire.
        </Text>

        <View style={s.legendBlock}>
          <Text style={s.legendSection}>Marqueurs de randonnée (cliquables)</Text>
          <Text style={s.legendItem}>🥾 Randonnée · 🧗 Via ferrata · 🏔 Alpinisme</Text>
          <View style={s.legendRow}>
            <View style={[s.swatch, { backgroundColor: '#8fd19e' }]} />
            <Text style={s.legendItem}>Risque faible</Text>
            <View style={[s.swatch, { backgroundColor: '#ffe066', marginLeft: 10 }]} />
            <Text style={s.legendItem}>Limité</Text>
            <View style={[s.swatch, { backgroundColor: '#ffb55c', marginLeft: 10 }]} />
            <Text style={s.legendItem}>Marqué</Text>
            <View style={[s.swatch, { backgroundColor: '#ff7b72', marginLeft: 10 }]} />
            <Text style={s.legendItem}>Fort</Text>
          </View>
        </View>

        <View style={s.legendBlock}>
          <Text style={s.legendSection}>Itinéraire & Suivi GPS</Text>
          <View style={s.legendRow}>
            <View style={[s.lineSwatch, { backgroundColor: '#15803d' }]} />
            <Text style={s.legendItem}>Tracé sélectionné (🟢 D = Départ, 🔴 A = Arrivée)</Text>
          </View>
          <View style={s.legendRow}>
            <View style={[s.swatch, { backgroundColor: '#2563eb' }]} />
            <Text style={s.legendItem}>Votre position GPS en direct + boussole</Text>
          </View>
          <View style={s.legendRow}>
            <View style={[s.lineSwatch, { backgroundColor: '#ea580c' }]} />
            <Text style={s.legendItem}>Votre trace GPS enregistrée en direct</Text>
          </View>
        </View>

        <View style={s.legendBlock}>
          <Text style={s.legendSection}>Calques optionnels (via 🗂️)</Text>
          <Text style={s.legendItem}>
            <Text style={{ fontWeight: '700' }}>Sentiers balisés (GR/PR)</Text> : 🔴 rouge = Grande Randonnée (GR), 🔵 bleu = itinéraire régional (GRP), 🟡/🟢 = promenade locale (PR). Calque informatif non cliquable.
          </Text>
          <Text style={[s.legendItem, { marginTop: 6 }]}>
            <Text style={{ fontWeight: '700' }}>{'Pentes > 30° IGN'}</Text> : 🟡 30–35° · 🟠 35–40° · 🔴 40–45° · 🟣 {'>'} 45° (terrain avalancheux).
          </Text>
        </View>

        <Btn t="J’ai compris" onPress={() => setLegendOpen(false)} />
      </SheetModal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: THEME.bg },
  rootWide: { flexDirection: 'row' },
  sidebar: {
    width: 350,
    backgroundColor: THEME.surface,
    borderRightWidth: 1,
    borderColor: THEME.border,
    padding: 14,
  },
  sideSectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.textMuted,
    textTransform: 'uppercase',
  },
  sideItem: {
    padding: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
    marginBottom: 8,
  },
  sideItemActive: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
  },
  mapWrap: { flex: 1, position: 'relative' },
  topOverlay: {
    position: 'absolute',
    top: 10,
    left: 12,
    right: 12,
    zIndex: 20,
  },
  floatSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(255,255,255,0.97)',
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW,
  },
  floatInput: { flex: 1, fontSize: 14, color: THEME.text, height: '100%' },
  goPill: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  floatPill: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    ...SHADOW,
  },
  placeMenu: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    marginTop: 6,
    padding: 6,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW_LG,
  },
  placeRow: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8 },
  inlineLegend: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 68,
    backgroundColor: 'rgba(255,255,255,0.94)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    zIndex: 18,
    ...SHADOW,
  },
  inlineLegendText: { fontSize: 11, fontWeight: '600', color: THEME.text },
  rightControls: {
    position: 'absolute',
    right: 12,
    top: 16,
    gap: 8,
    zIndex: 22,
  },
  fab: {
    width: 54,
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.97)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW,
  },
  fabActive: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primary,
  },
  northFab: {
    backgroundColor: '#FFFFFF',
    borderColor: '#FECACA',
  },
  fabLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: THEME.textSecondary,
  },
  fabLabelActive: {
    color: THEME.primary,
  },
  bottomCard: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW_LG,
    zIndex: 30,
  },
  cardHeadTitle: { fontSize: 16, fontWeight: '800', color: THEME.text },
  cardSub: { fontSize: 12, color: THEME.textMuted, marginTop: 2 },
  closeX: { color: THEME.textMuted, fontWeight: '700', fontSize: 16, paddingLeft: 6 },
  previewStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
  previewStatText: { fontSize: 13, fontWeight: '700', color: THEME.text },
  offRoutePill: {
    backgroundColor: THEME.danger,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  carouselWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 2,
    zIndex: 25,
  },
  carouselHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    marginBottom: 6,
  },
  carouselTogglePill: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW,
  },
  legendMiniPill: {
    backgroundColor: 'rgba(255,255,255,0.96)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
    ...SHADOW,
  },
  carouselCard: {
    width: 248,
    backgroundColor: 'rgba(255,255,255,0.98)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    ...SHADOW_LG,
  },
  basemapOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
  },
  basemapOptionActive: {
    borderColor: THEME.primary,
    backgroundColor: THEME.primarySoft,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
  legendBlock: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  legendSection: {
    fontSize: 13,
    fontWeight: '800',
    color: THEME.text,
    marginBottom: 6,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 3,
  },
  legendItem: {
    fontSize: 12,
    color: THEME.textSecondary,
    lineHeight: 18,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.2)',
  },
  lineSwatch: {
    width: 18,
    height: 4,
    borderRadius: 2,
  },
});
