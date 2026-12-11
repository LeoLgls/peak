import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { THEME } from '../theme';
import { Act, SavedTripKind } from '../types';
import { Btn, Pill, SheetModal, ui } from './UI';

type Props = {
  visible: boolean;
  onClose: () => void;
  initialName: string;
  initialAct: Act;
  initialNotes?: string;
  kind: SavedTripKind;
  statsSummary?: string;
  onConfirmSave: (data: { name: string; act: Act; notes: string }) => void;
  onExportGpx?: () => void;
  onExportGeoJson?: () => void;
};

const KIND_LABELS: Record<SavedTripKind, { badge: string; title: string; subtitle: string }> = {
  custom: {
    badge: '✏️ Tracé personnalisé',
    title: 'Enregistrer mon tracé',
    subtitle: 'Sauvegardé localement dans « Mes parcours » (accessible sans réseau).',
  },
  recorded: {
    badge: '🔴 Sortie GPS enregistrée',
    title: 'Archiver ma sortie GPS',
    subtitle: 'Conserve votre trace réelle, le chrono, la distance et le dénivelé sur ce téléphone.',
  },
  offline: {
    badge: '📥 Parcours hors-ligne',
    title: 'Enregistrer dans Mes parcours',
    subtitle: 'Tracé, profil altimétrique et météo accessibles sans réseau dans « Mes parcours ».',
  },
};

export function SaveRouteModal({
  visible,
  onClose,
  initialName,
  initialAct,
  initialNotes = '',
  kind,
  statsSummary,
  onConfirmSave,
  onExportGpx,
  onExportGeoJson,
}: Props) {
  const [name, setName] = useState(initialName);
  const [act, setAct] = useState<Act>(initialAct);
  const [notes, setNotes] = useState(initialNotes);

  useEffect(() => {
    if (visible) {
      setName(initialName);
      setAct(initialAct);
      setNotes(initialNotes);
    }
  }, [visible, initialName, initialAct, initialNotes]);

  const info = KIND_LABELS[kind];

  return (
    <SheetModal visible={visible} title={info.title} onClose={onClose}>
      <View style={s.badgeRow}>
        <View style={s.badge}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primary }}>{info.badge}</Text>
        </View>
        {!!statsSummary && (
          <Text style={{ fontSize: 12, fontWeight: '600', color: THEME.textSecondary }}>
            {statsSummary}
          </Text>
        )}
      </View>

      <Text style={[ui.mut, { marginBottom: 12 }]}>{info.subtitle}</Text>

      <Text style={ui.fieldLabel}>Nom du parcours</Text>
      <TextInput
        style={ui.input}
        value={name}
        onChangeText={setName}
        placeholder="Ex. Boucle Grand Som, Sortie dimanche…"
        placeholderTextColor={THEME.textMuted}
      />

      <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Activité</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {(
          [
            ['rando', '🥾 Randonnée'],
            ['via', '🧗 Via ferrata'],
            ['alpi', '🏔 Alpinisme'],
          ] as [Act, string][]
        ).map(([k, lbl]) => (
          <Pill key={k} label={lbl} active={act === k} onPress={() => setAct(k)} />
        ))}
      </View>

      <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Notes personnelles (facultatif)</Text>
      <TextInput
        style={s.notesInput}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        value={notes}
        onChangeText={setNotes}
        placeholder="Ex. Parking plein après 9h, point d’eau au km 4, névé en face nord…"
        placeholderTextColor={THEME.textMuted}
      />

      <Btn
        style={{ marginTop: 14 }}
        t="💾 Enregistrer dans Mes parcours"
        onPress={() => {
          onConfirmSave({
            name: name.trim() || initialName,
            act,
            notes: notes.trim(),
          });
          onClose();
        }}
      />

      {(onExportGpx || onExportGeoJson) && (
        <View style={s.exportBox}>
          <Text style={ui.fieldLabel}>Exporter aussi en fichier externe</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            {onExportGpx && (
              <Btn
                compact
                variant="outline"
                t="📤 Format GPX"
                style={{ flex: 1 }}
                onPress={onExportGpx}
              />
            )}
            {onExportGeoJson && (
              <Btn
                compact
                variant="outline"
                t="🌐 Format GeoJSON"
                style={{ flex: 1 }}
                onPress={onExportGeoJson}
              />
            )}
          </View>
        </View>
      )}
    </SheetModal>
  );
}

const s = StyleSheet.create({
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  badge: {
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  notesInput: {
    minHeight: 74,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 12,
    padding: 11,
    backgroundColor: THEME.surface,
    color: THEME.text,
    fontSize: 14,
  },
  exportBox: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: THEME.surfaceAlt,
  },
});
