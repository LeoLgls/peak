import React from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { Banner, Btn, Section, ui } from '../components/UI';
import { formatAge, formatDMS } from '../geo';
import { THEME } from '../theme';
import { LiveLocation } from '../types';

type Props = {
  isWide: boolean;
  location: LiveLocation | null;
  error: string | null;
  onRefresh: () => void;
  onShowOnMap: () => void;
};

export function SosScreen({ isWide, location, error, onRefresh, onShowOnMap }: Props) {
  const smsBody = location
    ? `URGENCE MONTAGNE. Position GPS : ${location.lat.toFixed(5)}, ${location.lon.toFixed(5)} (${formatDMS(location.lat, true)} ${formatDMS(location.lon, false)}), alt. ${
        location.altitude != null ? Math.round(location.altitude) + ' m' : 'inconnue'
      }, precision +/-${Math.round(location.accuracy ?? 0)} m.`
    : 'URGENCE MONTAGNE. Besoin de secours.';

  return (
    <ScrollView
      contentContainerStyle={[s.container, isWide && s.containerWide]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[ui.h1, { color: THEME.dangerText }]}>Secours & Urgence</Text>
      <Text style={[ui.mut, { marginTop: 4, marginBottom: 14 }]}>
        Coordonnées GPS relevées en continu pour transmission rapide aux secours en montagne (PGHM / 112).
      </Text>

      {/* Primary Emergency Actions */}
      <View style={s.emergencyCard}>
        <Btn
          variant="danger"
          t="📞 Appeler le 112 (Secours Europe / Montagne)"
          onPress={() => Linking.openURL('tel:112')}
        />
        <Btn
          variant="outline"
          style={{ marginTop: 10 }}
          t="💬 Envoyer un SMS au 114 avec mon GPS"
          onPress={() => {
            const sep = Platform.OS === 'ios' ? '&' : '?';
            Linking.openURL(`sms:114${sep}body=${encodeURIComponent(smsBody)}`);
          }}
        />
      </View>

      {/* Live GPS Coordinates Card */}
      <View style={ui.card}>
        <View style={ui.row}>
          <Text style={ui.cardTitle}>📍 Ma position GPS en direct</Text>
          <Pressable onPress={onRefresh}>
            <Text style={{ color: THEME.primary, fontWeight: '700', fontSize: 13 }}>Actualiser</Text>
          </Pressable>
        </View>

        {error && <Banner tone="warn">{error}</Banner>}

        {location ? (
          <View style={s.coordsBox}>
            <Text style={s.coordLabel}>WGS84 (Décimal)</Text>
            <Text style={s.coordVal}>
              {location.lat.toFixed(5)}, {location.lon.toFixed(5)}
            </Text>

            <Text style={[s.coordLabel, { marginTop: 10 }]}>Degrés Minutes Secondes (PGHM)</Text>
            <Text style={s.coordVal}>
              {formatDMS(location.lat, true)}   {formatDMS(location.lon, false)}
            </Text>

            <View style={{ flexDirection: 'row', gap: 16, marginTop: 10 }}>
              <Text style={ui.mut}>
                Altitude : <Text style={{ fontWeight: '700', color: THEME.text }}>{location.altitude != null ? `${Math.round(location.altitude)} m` : 'inconnue'}</Text>
              </Text>
              <Text style={ui.mut}>
                Précision : <Text style={{ fontWeight: '700', color: THEME.text }}>±{Math.round(location.accuracy ?? 0)} m</Text>
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: THEME.textMuted, marginTop: 6 }}>
              Relevé {formatAge(location.timestamp)}
            </Text>
          </View>
        ) : (
          <Text style={[ui.mut, { marginTop: 10 }]}>Acquisition du signal GPS en cours…</Text>
        )}

        <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
          <Btn
            compact
            variant="soft"
            t="🗺️ Voir sur la carte"
            style={{ flex: 1 }}
            onPress={onShowOnMap}
          />
          {location && (
            <Btn
              compact
              variant="outline"
              t="Partager lien GPS"
              style={{ flex: 1 }}
              onPress={() =>
                Share.share({
                  message: `Ma position GPS :\n${location.lat.toFixed(5)}, ${location.lon.toFixed(5)} (${formatDMS(location.lat, true)} ${formatDMS(location.lon, false)})\nAltitude : ${
                    location.altitude != null ? Math.round(location.altitude) + ' m' : 'inconnue'
                  }\nOpenStreetMap : https://www.openstreetmap.org/?mlat=${location.lat.toFixed(5)}&mlon=${location.lon.toFixed(5)}#map=16/${location.lat.toFixed(5)}/${location.lon.toFixed(5)}`,
                })
              }
            />
          )}
        </View>
      </View>

      {/* Expandable Rescue Protocol (shown on demand) */}
      <Section title="Protocole d’alerte — À dire aux secours">
        <View style={{ gap: 6 }}>
          <Text style={{ color: THEME.text, fontSize: 14 }}>1. Votre identité et votre numéro de téléphone</Text>
          <Text style={{ color: THEME.text, fontSize: 14 }}>2. Votre position exacte (WGS84 / DMS / altitude ci-dessus)</Text>
          <Text style={{ color: THEME.text, fontSize: 14 }}>3. Nombre de personnes et état de chaque victime</Text>
          <Text style={{ color: THEME.text, fontSize: 14 }}>4. Nature de l’accident et météo locale (vent, brouillard pour hélicoptère)</Text>
          <Text style={[ui.mut, { marginTop: 6 }]}>
            Restez joignable, préservez votre batterie et ne raccrochez qu’à la demande des secours.
          </Text>
        </View>
      </Section>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 42,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  containerWide: {
    paddingHorizontal: 28,
    paddingTop: 28,
  },
  emergencyCard: {
    backgroundColor: THEME.dangerBg,
    borderWidth: 1,
    borderColor: THEME.dangerBorder,
    borderRadius: 18,
    padding: 16,
    marginBottom: 8,
  },
  coordsBox: {
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 12,
    padding: 14,
    marginTop: 12,
  },
  coordLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.textMuted,
    textTransform: 'uppercase',
  },
  coordVal: {
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontSize: 16,
    fontWeight: '700',
    color: THEME.text,
    marginTop: 2,
  },
});
