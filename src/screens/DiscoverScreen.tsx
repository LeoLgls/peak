import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MASSIF_LIST } from '../api';
import { Banner, Btn, Dropdown, Pill, RiskChip, SheetModal, ui } from '../components/UI';
import { AL, computeRisk, DF, difficultyFromDetail, formatAge, formatElapsed } from '../geo';
import { MASSIF_THEMES, SHADOW, THEME } from '../theme';
import {
  Bra,
  CachedResult,
  Hike,
  HikeDetail,
  PlaceResult,
  Profile,
  SavedOfflineTrip,
  SavedTripKind,
  Season,
  Wx,
} from '../types';

type Props = {
  isWide: boolean;
  profile: Profile | null;
  season: Season;
  setSeason: (s: Season) => void;
  massifKey: string;
  actFilter: string;
  setActFilter: (v: string) => void;
  diffFilter: string;
  setDiffFilter: (v: string) => void;
  searchQuery: string;
  setSearchQuery: (v: string) => void;
  placeResults: PlaceResult[];
  searchingPlaces: boolean;
  onPlaceSearch: () => void;
  onPickPlace: (p: PlaceResult) => void;
  onSelectMassif: (key: string) => void;
  onGlobalView: () => void;
  onOpenMap: () => void;
  onAroundMe: () => void;
  onStartCustomRoute: () => void;
  onOpenHike: (hike: Hike) => void;
  onPreviewOnMap: (hike: Hike) => void;
  activeHike: Hike | null;
  isRecording: boolean;
  onResumeTrip: () => void;
  hikes: Hike[];
  hikesLoading: boolean;
  hikesError: string | null;
  hikesMeta: { ts: number; stale: boolean; label: string } | null;
  detailsMap: Record<string, CachedResult<HikeDetail>>;
  wxMap: Record<string, CachedResult<Wx>>;
  braMap: Record<string, CachedResult<Bra>>;
  offlineTrips: SavedOfflineTrip[];
  onOpenOfflineTrip: (trip: SavedOfflineTrip) => void;
  onEditOfflineTrip: (trip: SavedOfflineTrip) => void;
  onExportTripGpx: (trip: SavedOfflineTrip) => void;
  onExportTripGeoJson: (trip: SavedOfflineTrip) => void;
  onDeleteOfflineTrip: (id: string) => void;
  initialSubView?: 'trails' | 'offline';
};

export function DiscoverScreen(props: Props) {
  const {
    isWide,
    profile,
    season,
    setSeason,
    massifKey,
    actFilter,
    setActFilter,
    diffFilter,
    setDiffFilter,
    searchQuery,
    setSearchQuery,
    placeResults,
    searchingPlaces,
    onPlaceSearch,
    onPickPlace,
    onSelectMassif,
    onGlobalView,
    onOpenMap,
    onAroundMe,
    onStartCustomRoute,
    onOpenHike,
    onPreviewOnMap,
    activeHike,
    isRecording,
    onResumeTrip,
    hikes,
    hikesLoading,
    hikesError,
    hikesMeta,
    detailsMap,
    wxMap,
    braMap,
    offlineTrips,
    onOpenOfflineTrip,
    onEditOfflineTrip,
    onExportTripGpx,
    onExportTripGeoJson,
    onDeleteOfflineTrip,
    initialSubView,
  } = props;

  const [filterOpen, setFilterOpen] = useState(false);
  const [subView, setSubView] = useState<'trails' | 'offline'>(initialSubView ?? 'trails');
  const [savedFilter, setSavedFilter] = useState<'all' | SavedTripKind>('all');
  const activeFilterCount =
    [actFilter, diffFilter].filter(Boolean).length + (season === 'hiver' ? 1 : 0);

  const visibleSaved = offlineTrips.filter((t) => {
    const k: SavedTripKind = t.kind ?? (t.hike.isCustom ? 'custom' : 'offline');
    return savedFilter === 'all' || k === savedFilter;
  });

  return (
    <ScrollView
      contentContainerStyle={[s.container, isWide && s.containerWide]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Section */}
      <View style={s.hero}>
        <View style={{ flex: 1 }}>
          <Text style={s.kicker}>
            {season === 'hiver' ? '❄️ Saison Hiver' : '☀️ Saison Été'}
            {profile?.nom ? ` · Bonjour ${profile.nom}` : ''}
          </Text>
          <Text style={ui.h1}>Préparez votre prochaine sortie</Text>
          <Text style={[ui.mut, { marginTop: 4 }]}>
            Cartes IGN, itinéraires balisés, météo d’altitude et suivi GPS en direct.
          </Text>
        </View>
      </View>

      {/* Clean Search Bar + Filter Trigger */}
      <View style={s.searchBox}>
        <Text style={{ fontSize: 16, marginLeft: 4 }}>🔍</Text>
        <TextInput
          style={s.searchInput}
          placeholder="Rechercher un sommet, un refuge, un sentier…"
          placeholderTextColor={THEME.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={onPlaceSearch}
          returnKeyType="search"
        />
        {searchingPlaces ? (
          <ActivityIndicator size="small" color={THEME.primary} style={{ marginRight: 8 }} />
        ) : searchQuery.trim().length >= 2 ? (
          <Pressable style={s.searchGoBtn} onPress={onPlaceSearch}>
            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>Chercher</Text>
          </Pressable>
        ) : null}
        <Pressable
          style={[s.filterBtn, activeFilterCount > 0 && s.filterBtnActive]}
          onPress={() => setFilterOpen(true)}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: activeFilterCount > 0 ? '#fff' : THEME.text,
            }}
          >
            ⚙ Filtres{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Text>
        </Pressable>
      </View>

      {/* Place Search Results Dropdown */}
      {placeResults.length > 0 && (
        <View style={s.resultsCard}>
          <Text style={s.resultsHeader}>Lieux trouvés (IGN / OSM)</Text>
          {placeResults.map((p) => (
            <Pressable
              key={p.id}
              style={({ pressed }) => [s.placeItem, pressed && { backgroundColor: THEME.surfaceAlt }]}
              onPress={() => onPickPlace(p)}
            >
              <Text style={{ fontSize: 15 }}>📍</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600', color: THEME.text, fontSize: 14 }}>{p.name}</Text>
                <Text style={{ fontSize: 12, color: THEME.textMuted }} numberOfLines={1}>
                  {p.subtitle}
                </Text>
              </View>
              <Text style={{ color: THEME.primary, fontSize: 12, fontWeight: '700' }}>Explorer →</Text>
            </Pressable>
          ))}
        </View>
      )}

      {/* Active Trip / Live Recording Quick Resume Card */}
      {activeHike && (
        <Pressable
          style={({ pressed }) => [
            s.activeCard,
            isRecording && s.activeCardLive,
            pressed && { opacity: 0.92 },
          ]}
          onPress={onResumeTrip}
        >
          <View style={{ flex: 1 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: '800',
                letterSpacing: 0.5,
                color: isRecording ? '#FCA5A5' : '#A7F3D0',
                textTransform: 'uppercase',
              }}
            >
              {isRecording ? '● Enregistrement GPS en cours' : 'Sortie sélectionnée'}
            </Text>
            <Text style={{ fontSize: 16, fontWeight: '700', color: '#fff', marginTop: 2 }}>
              {activeHike.n}
            </Text>
            <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 }}>
              {activeHike.mLabel} · Touchez pour ouvrir le tableau de bord
            </Text>
          </View>
          <View style={s.resumePill}>
            <Text style={{ color: THEME.primary, fontWeight: '700', fontSize: 13 }}>Ouvrir →</Text>
          </View>
        </Pressable>
      )}

      {/* 3 Clean Action Shortcuts */}
      <View style={s.shortcutsGrid}>
        <Pressable
          style={({ pressed }) => [s.shortcutCard, pressed && s.cardPressed]}
          onPress={onOpenMap}
        >
          <View style={[s.shortcutIcon, { backgroundColor: '#DCFCE7' }]}>
            <Text style={{ fontSize: 20 }}>🗺️</Text>
          </View>
          <Text style={s.shortcutTitle}>Carte IGN</Text>
          <Text style={s.shortcutSub}>Topo & Pentes</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [s.shortcutCard, pressed && s.cardPressed]}
          onPress={onStartCustomRoute}
        >
          <View style={[s.shortcutIcon, { backgroundColor: '#FEF3C7' }]}>
            <Text style={{ fontSize: 20 }}>✏️</Text>
          </View>
          <Text style={s.shortcutTitle}>Tracer A → B</Text>
          <Text style={s.shortcutSub}>Créer mon tracé</Text>
        </Pressable>

        <Pressable
          style={({ pressed }) => [
            s.shortcutCard,
            subView === 'offline' && { borderColor: THEME.primary, backgroundColor: THEME.primarySoft },
            pressed && s.cardPressed,
          ]}
          onPress={() => setSubView('offline')}
        >
          <View style={[s.shortcutIcon, { backgroundColor: '#DBEAFE' }]}>
            <Text style={{ fontSize: 20 }}>💾</Text>
          </View>
          <Text style={s.shortcutTitle}>Mes parcours</Text>
          <Text style={s.shortcutSub}>
            {offlineTrips.length} enregistré{offlineTrips.length > 1 ? 's' : ''}
          </Text>
        </Pressable>
      </View>

      {/* Massifs Explorer */}
      <View style={s.sectionHead}>
        <Text style={ui.h2}>Massifs</Text>
        <Pressable onPress={onOpenMap}>
          <Text style={s.link}>Voir sur la carte →</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 10, paddingBottom: 6 }}
      >
        <Pressable
          onPress={() => {
            setSubView('trails');
            onGlobalView();
          }}
          style={({ pressed }) => [
            s.massifCard,
            { backgroundColor: massifKey === 'all' ? THEME.primary : '#E6F4EC' },
            massifKey === 'all' && { borderColor: THEME.primary },
            pressed && { opacity: 0.88 },
          ]}
        >
          <Text
            style={{
              fontSize: 15,
              fontWeight: '800',
              color: massifKey === 'all' ? '#FFFFFF' : THEME.primary,
            }}
          >
            🌍 France entière
          </Text>
          <Text
            style={{
              fontSize: 12,
              color: massifKey === 'all' ? 'rgba(255,255,255,0.82)' : THEME.textSecondary,
              marginTop: 4,
            }}
            numberOfLines={2}
          >
            Tous les 17 massifs français
          </Text>
        </Pressable>

        {MASSIF_LIST.map((m) => {
          const theme = MASSIF_THEMES[m.id] ?? { bg: THEME.surfaceAlt, accent: THEME.primary, tagline: 'Alpes' };
          const selected = massifKey === m.id && hikesMeta?.label === m.n;
          return (
            <Pressable
              key={m.id}
              onPress={() => {
                setSubView('trails');
                onSelectMassif(m.id);
              }}
              style={({ pressed }) => [
                s.massifCard,
                { backgroundColor: selected ? THEME.primary : theme.bg },
                selected && { borderColor: THEME.primary },
                pressed && { opacity: 0.88 },
              ]}
            >
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '800',
                  color: selected ? '#FFFFFF' : theme.accent,
                }}
              >
                {m.n}
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  color: selected ? 'rgba(255,255,255,0.82)' : THEME.textSecondary,
                  marginTop: 4,
                }}
                numberOfLines={2}
              >
                {theme.tagline}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Trails / Mes parcours Section Header */}
      <View style={[s.sectionHead, { marginTop: 22 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Pressable onPress={() => setSubView('trails')}>
            <Text style={[ui.h2, subView !== 'trails' && { color: THEME.textMuted, fontWeight: '600' }]}>
              {hikesMeta ? hikesMeta.label : 'Itinéraires'}
            </Text>
          </Pressable>
          <Pressable onPress={() => setSubView('offline')}>
            <Text style={[ui.h2, subView !== 'offline' && { color: THEME.textMuted, fontWeight: '600' }]}>
              💾 Mes parcours ({offlineTrips.length})
            </Text>
          </Pressable>
        </View>
        {subView === 'trails' && hikes.length > 0 && (
          <Text style={{ fontSize: 12, color: THEME.textMuted, fontWeight: '600' }}>
            {hikes.length} parcours
          </Text>
        )}
      </View>

      {subView === 'trails' ? (
        <View>
          {hikesMeta?.stale && (
            <Banner tone="warn">
              Mode hors-ligne : liste chargée depuis le cache ({formatAge(hikesMeta.ts)}).
            </Banner>
          )}
          {hikesError && <Banner tone="warn">{hikesError}</Banner>}

          {hikesLoading ? (
            <View style={s.loadingBox}>
              <ActivityIndicator size="small" color={THEME.primary} />
              <Text style={ui.mut}>Recherche des itinéraires balisés OpenStreetMap…</Text>
            </View>
          ) : hikes.length === 0 ? (
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Aucun itinéraire trouvé ici</Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                Essayez un autre massif, élargissez les filtres ou tracez votre propre parcours sur la carte.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn compact variant="soft" t="Réinitialiser les filtres" onPress={() => { setActFilter(''); setDiffFilter(''); setSearchQuery(''); }} />
                <Btn compact t="Tracer sur la carte" onPress={onStartCustomRoute} />
              </View>
            </View>
          ) : (
            <View style={[s.trailList, isWide && s.trailGridWide]}>
              {hikes.map((h) => {
                const det = detailsMap[h.id]?.data;
                const wx = wxMap[h.id]?.data;
                const bra = braMap[h.m]?.data;
                const r = computeRisk(h, season, profile, det, wx, bra);
                const effDiff = difficultyFromDetail(h.d, det);
                const isSaved = offlineTrips.some((t) => t.hike.id === h.id);

                return (
                  <Pressable
                    key={h.id}
                    style={({ pressed }) => [
                      s.trailCard,
                      isWide && s.trailCardWide,
                      pressed && s.cardPressed,
                    ]}
                    onPress={() => onOpenHike(h)}
                  >
                    <View style={ui.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={s.trailTitle} numberOfLines={1}>
                          {h.n}
                        </Text>
                        <Text style={s.trailMeta} numberOfLines={1}>
                          {h.mLabel} · {AL[h.a]} · {DF[effDiff]}
                          {isSaved ? ' · 📥' : ''}
                        </Text>
                      </View>
                      <RiskChip n={r.n} compact />
                    </View>

                    <View style={s.trailFooter}>
                      <Text style={{ fontSize: 12, color: THEME.textSecondary, fontWeight: '500' }}>
                        {det ? `${det.km} km · +${det.dp} m · ${det.a1} m` : 'Touchez pour charger tracé & météo'}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onPreviewOnMap(h);
                          }}
                          hitSlop={8}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.textSecondary }}>
                            Carte
                          </Text>
                        </Pressable>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primary }}>
                          Fiche →
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      ) : (
        <View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 6, marginBottom: 12 }}
          >
            {(
              [
                ['all', `Tous (${offlineTrips.length})`],
                ['custom', '✏️ Mes tracés'],
                ['recorded', '🔴 Sorties GPS'],
                ['offline', '📥 Hors-ligne'],
              ] as const
            ).map(([k, lbl]) => (
              <Pill key={k} label={lbl} active={savedFilter === k} onPress={() => setSavedFilter(k)} />
            ))}
          </ScrollView>

          {visibleSaved.length === 0 ? (
            <View style={ui.card}>
              <Text style={ui.cardTitle}>Aucun parcours enregistré ici</Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                Tracez un itinéraire A → B sur la carte puis cliquez sur « 💾 Enregistrer », ou enregistrez n’importe quelle sortie pour la retrouver ici même hors-ligne.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn compact t="✏️ Tracer un parcours" onPress={onStartCustomRoute} />
                <Btn compact variant="soft" t="🗺️ Carte IGN" onPress={onOpenMap} />
              </View>
            </View>
          ) : (
            <View style={[s.trailList, isWide && s.trailGridWide]}>
              {visibleSaved.map((t) => {
                const kind: SavedTripKind = t.kind ?? (t.hike.isCustom ? 'custom' : 'offline');
                const badgeText =
                  kind === 'recorded'
                    ? '🔴 Sortie GPS'
                    : kind === 'custom'
                      ? '✏️ Mon tracé'
                      : '📥 Hors-ligne';

                return (
                  <Pressable
                    key={t.hike.id}
                    style={({ pressed }) => [
                      s.trailCard,
                      isWide && s.trailCardWide,
                      pressed && s.cardPressed,
                    ]}
                    onPress={() => onOpenOfflineTrip(t)}
                  >
                    <View style={ui.row}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: THEME.primaryMid }}>
                          {badgeText} · {AL[t.hike.a]} · {formatAge(t.savedAt)}
                        </Text>
                        <Text style={[s.trailTitle, { marginTop: 2 }]} numberOfLines={1}>
                          {t.hike.n}
                        </Text>
                        <Text style={s.trailMeta}>
                          {t.detail.km} km · +{t.detail.dp} m · max {t.detail.a1} m
                          {t.recordedDurationMs ? ` · ⏱ ${formatElapsed(t.recordedDurationMs)}` : ''}
                        </Text>
                        {!!t.notes && (
                          <Text style={{ fontSize: 12, color: THEME.textSecondary, marginTop: 4 }} numberOfLines={2}>
                            “{t.notes}”
                          </Text>
                        )}
                      </View>
                    </View>

                    <View style={[s.trailFooter, { flexWrap: 'wrap', gap: 10 }]}>
                      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onEditOfflineTrip(t);
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.textSecondary }}>
                            Renommer
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onExportTripGpx(t);
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.textSecondary }}>
                            GPX
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onExportTripGeoJson(t);
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.textSecondary }}>
                            GeoJSON
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={(e) => {
                            e.stopPropagation?.();
                            onDeleteOfflineTrip(t.hike.id);
                          }}
                        >
                          <Text style={{ fontSize: 12, fontWeight: '600', color: THEME.danger }}>
                            Suppr.
                          </Text>
                        </Pressable>
                      </View>
                      <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primary }}>
                        Ouvrir →
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      )}

      {/* On-Demand Filter Modal */}
      <SheetModal
        visible={filterOpen}
        title="Filtres & Saison"
        onClose={() => setFilterOpen(false)}
      >
        <Dropdown
          label="Saison"
          value={season}
          onChange={(v) => setSeason(v as Season)}
          options={[
            ['ete', '☀️ Été'],
            ['hiver', '❄️ Hiver (pentes >30° & risques neige)'],
          ]}
        />
        <Dropdown
          label="Activité"
          value={actFilter}
          onChange={setActFilter}
          options={[
            ['', 'Toutes les activités'],
            ['rando', 'Randonnée'],
            ['via', 'Via ferrata'],
            ['alpi', 'Alpinisme'],
          ]}
        />
        <Dropdown
          label="Difficulté"
          value={diffFilter}
          onChange={setDiffFilter}
          options={[
            ['', 'Toutes les difficultés'],
            ['1', 'Facile'],
            ['2', 'Soutenue'],
            ['3', 'Engagée'],
          ]}
        />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Btn
            variant="outline"
            t="Réinitialiser"
            style={{ flex: 1 }}
            onPress={() => {
              setActFilter('');
              setDiffFilter('');
              setSeason('ete');
            }}
          />
          <Btn t="Appliquer" style={{ flex: 1 }} onPress={() => setFilterOpen(false)} />
        </View>
      </SheetModal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 42,
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
  },
  containerWide: {
    paddingHorizontal: 28,
    paddingTop: 28,
  },
  hero: {
    marginBottom: 16,
  },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: THEME.primaryMid,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 16,
    paddingHorizontal: 10,
    height: 52,
    ...SHADOW,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: THEME.text,
    height: '100%',
  },
  searchGoBtn: {
    backgroundColor: THEME.primary,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  filterBtn: {
    backgroundColor: THEME.surfaceAlt,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  filterBtnActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  resultsCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    marginTop: 8,
    padding: 8,
    ...SHADOW,
  },
  resultsHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
    textTransform: 'uppercase',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  placeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 10,
  },
  activeCard: {
    marginTop: 14,
    backgroundColor: THEME.primary,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    ...SHADOW,
  },
  activeCardLive: {
    backgroundColor: '#7F1D1D',
  },
  resumePill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  shortcutsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    marginBottom: 22,
  },
  shortcutCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 13,
    ...SHADOW,
  },
  shortcutIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  shortcutTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.text,
  },
  shortcutSub: {
    fontSize: 11,
    color: THEME.textMuted,
    marginTop: 2,
  },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  link: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.primaryMid,
  },
  massifCard: {
    width: 158,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(15,23,42,0.06)',
  },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 20,
  },
  trailList: {
    gap: 10,
  },
  trailGridWide: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  trailCard: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 15,
    ...SHADOW,
  },
  trailCardWide: {
    width: '48.8%',
  },
  trailTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: THEME.text,
  },
  trailMeta: {
    fontSize: 12,
    color: THEME.textMuted,
    marginTop: 3,
  },
  trailFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
  cardPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
