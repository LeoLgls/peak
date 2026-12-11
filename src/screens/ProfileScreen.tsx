import React, { useState } from 'react';
import {
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { clearApiCache } from '../api';
import { PeakLogo } from '../components/PeakLogo';
import { Banner, Btn, Dropdown, Section, ui } from '../components/UI';
import { BETA_CONFIG } from '../config';
import { SHADOW, THEME } from '../theme';
import { Act, Profile } from '../types';

type Props = {
  isWide: boolean;
  initial: Profile | null;
  offlineCount: number;
  feedbackCount: number;
  onSave: (p: Profile) => void;
  onGoOffline: () => void;
  onOpenFeedback: () => void;
};

export function ProfileScreen({
  isWide,
  initial,
  offlineCount,
  feedbackCount,
  onSave,
  onGoOffline,
  onOpenFeedback,
}: Props) {
  const [nom, setNom] = useState(initial?.nom ?? '');
  const [n, setN] = useState(String(initial?.n ?? 2));
  const [a, setA] = useState<string>(initial?.a ?? 'rando');
  const [h, setH] = useState<string>(initial?.h ?? 'non');
  const [braApiKey, setBraApiKey] = useState(initial?.braApiKey ?? '');
  const [ok, setOk] = useState(!!initial);
  const [err, setErr] = useState('');
  const [cacheMsg, setCacheMsg] = useState('');
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <ScrollView
      contentContainerStyle={[s.container, isWide && s.containerWide]}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={{ marginBottom: 14 }}>
        {!initial && (
          <View style={{ marginBottom: 12 }}>
            <PeakLogo size={46} withWordmark subtitle="MONTAGNE & NAVIGATION IGN" />
          </View>
        )}
        <Text style={ui.h1}>{initial ? 'Mon profil' : 'Préparez vos sorties en sécurité'}</Text>
        <Text style={[ui.mut, { marginTop: 4 }]}>
          Personnalisez votre niveau pour adapter l’estimation des risques et la liste de matériel.
        </Text>
      </View>

      <View style={ui.card}>
        <Text style={ui.fieldLabel}>Prénom (facultatif)</Text>
        <TextInput
          style={[ui.input, { marginBottom: 6 }]}
          value={nom}
          onChangeText={setNom}
          placeholder="Ex. Camille"
          placeholderTextColor={THEME.textMuted}
        />
        <Dropdown
          label="Niveau en montagne"
          value={n}
          onChange={setN}
          options={[
            ['1', 'Débutant'],
            ['2', 'Intermédiaire'],
            ['3', 'Confirmé'],
          ]}
        />
        <Dropdown
          label="Activité principale"
          value={a}
          onChange={setA}
          options={[
            ['rando', 'Randonnée'],
            ['via', 'Via ferrata'],
            ['alpi', 'Alpinisme'],
          ]}
        />
        <Dropdown
          label="Expérience hivernale (neige, avalanche)"
          value={h}
          onChange={setH}
          options={[
            ['non', 'Aucune'],
            ['parf', 'Occasionnelle'],
            ['reg', 'Régulière'],
          ]}
        />
      </View>

      {initial && (
        <View style={[ui.card, { borderColor: THEME.primarySoftBorder, backgroundColor: THEME.primarySoft }]}>
          <View style={ui.row}>
            <Text style={[ui.cardTitle, { color: THEME.primary }]}>🧪 Version Beta Testeurs</Text>
            <Text style={{ fontSize: 11, fontWeight: '700', color: THEME.primaryMid }}>
              v{BETA_CONFIG.appVersion}
            </Text>
          </View>
          <Text style={[ui.mut, { marginTop: 4 }]}>
            Tes retours terrain (bugs, cartes, tracés, idées) sont enregistrés même hors-ligne pour améliorer Peak.
          </Text>
          <Btn
            compact
            style={{ marginTop: 10 }}
            t={
              feedbackCount > 0
                ? `💬 Donner un avis / Voir mes retours (${feedbackCount})`
                : '💬 Donner mon avis de testeur'
            }
            onPress={onOpenFeedback}
          />
        </View>
      )}

      {/* Plain-language Options & Stored Data section with dedicated Help page */}
      <Section title="Options & Données enregistrées">
        <Pressable style={s.helpLinkBox} onPress={() => setHelpOpen(true)}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: THEME.primary }}>
              ❓ À quoi servent ces réglages ?
            </Text>
            <Text style={{ fontSize: 12, color: THEME.textSecondary, marginTop: 2 }}>
              Lire le guide simple (bulletin avalanche, données hors-ligne, sources).
            </Text>
          </View>
          <Text style={{ fontSize: 14, fontWeight: '700', color: THEME.primary }}>Ouvrir →</Text>
        </Pressable>

        <Text style={[ui.fieldLabel, { marginTop: 12 }]}>
          Bulletin avalanche automatique Météo-France (facultatif)
        </Text>
        <Text style={[ui.mut, { fontSize: 12, marginBottom: 6 }]}>
          Utile uniquement en hiver pour afficher directement la note de risque (1 à 5). Sans ce code, un lien vers le bulletin officiel reste toujours proposé.
        </Text>
        <TextInput
          style={ui.input}
          value={braApiKey}
          onChangeText={setBraApiKey}
          placeholder="Code d’accès personnel Météo-France (facultatif)"
          placeholderTextColor={THEME.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
        />

        {initial && (
          <View style={{ marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderColor: THEME.surfaceAlt }}>
            <Text style={ui.fieldLabel}>Stockage sur le téléphone</Text>
            <Text style={[ui.mut, { fontSize: 12, marginBottom: 8 }]}>
              Effacer les données temporaires force le rechargement d’une météo et de sentiers récents, sans toucher à vos sorties sauvegardées hors-ligne.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Btn
                compact
                variant="soft"
                t={`📥 Sorties hors-ligne (${offlineCount})`}
                style={{ flex: 1 }}
                onPress={onGoOffline}
              />
              <Btn
                compact
                variant="outline"
                t="Rafraîchir les données"
                onPress={async () => {
                  await clearApiCache();
                  setCacheMsg('✓ Données temporaires effacées : la prochaine météo et les sentiers seront rechargés en direct.');
                }}
              />
            </View>
          </View>
        )}
        {!!cacheMsg && <Text style={[ui.mut, { marginTop: 8, color: THEME.primaryMid }]}>{cacheMsg}</Text>}
      </Section>

      <Banner tone="info">
        Peak s’appuie sur des données réelles (IGN, OpenStreetMap, Open-Meteo). Il aide à la préparation mais ne remplace ni le bulletin officiel, ni votre jugement, ni un guide de montagne.
      </Banner>

      <View style={[ui.row, { marginVertical: 10, paddingHorizontal: 4 }]}>
        <Text style={{ color: THEME.text, fontWeight: '600', fontSize: 14 }}>
          J’ai compris et j’accepte
        </Text>
        <Switch value={ok} onValueChange={setOk} trackColor={{ true: THEME.primary }} />
      </View>

      {!!err && <Banner tone="warn">{err}</Banner>}

      <Btn
        t={initial ? 'Enregistrer les modifications' : 'Commencer à explorer →'}
        onPress={() => {
          if (!ok) {
            setErr('Activez « J’ai compris et j’accepte » pour continuer.');
            return;
          }
          onSave({
            nom: nom.trim(),
            n: +n as 1 | 2 | 3,
            a: a as Act,
            h: h as 'non' | 'parf' | 'reg',
            braApiKey: braApiKey.trim() || undefined,
          });
        }}
      />

      {/* Dedicated Plain-French Help & Explanations Page */}
      <Modal
        visible={helpOpen}
        animationType="slide"
        onRequestClose={() => setHelpOpen(false)}
      >
        <View style={s.helpPageRoot}>
          <View style={s.helpHeader}>
            <Pressable onPress={() => setHelpOpen(false)} style={s.backPill}>
              <Text style={{ fontSize: 13, fontWeight: '700', color: THEME.primary }}>← Retour au profil</Text>
            </Pressable>
            <Text style={{ fontSize: 14, fontWeight: '700', color: THEME.text }}>Guide & Explications</Text>
            <View style={{ width: 70 }} />
          </View>

          <ScrollView contentContainerStyle={s.helpBody} showsVerticalScrollIndicator={false}>
            <Text style={ui.h1}>Comment fonctionnent les données de Peak ?</Text>
            <Text style={[ui.mut, { marginTop: 4, marginBottom: 16 }]}>
              Tout est pensé pour fonctionner simplement, sans réglage technique obligatoire.
            </Text>

            <View style={ui.card}>
              <Text style={ui.h3}>❄️ 1. Le bulletin avalanche automatique (facultatif)</Text>
              <Text style={[ui.mut, { marginTop: 6 }]}>
                En été, vous n’en avez pas besoin. En hiver, Météo-France publie chaque jour un niveau de risque d’avalanche (de 1 à 5) par massif.
              </Text>
              <Text style={[ui.mut, { marginTop: 6 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Sans code :</Text> l’application fonctionne normalement et vous propose un lien direct vers le bulletin officiel Météo-France.
              </Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Avec un code gratuit :</Text> Peak affiche directement le chiffre du jour dans votre fiche sortie.
              </Text>

              <View style={s.stepsBox}>
                <Text style={{ fontWeight: '700', color: THEME.text, fontSize: 13, marginBottom: 6 }}>
                  Comment obtenir votre code gratuit (2 min) :
                </Text>
                <Text style={s.stepLine}>1. Créez un compte gratuit sur le portail Météo-France ci-dessous.</Text>
                <Text style={s.stepLine}>2. Choisissez le service gratuit « Bulletin d’estimation du Risque d’Avalanche (DPBRA) ».</Text>
                <Text style={s.stepLine}>3. Copiez le code d’accès généré dans votre espace personnel.</Text>
                <Text style={s.stepLine}>4. Revenez dans Peak et collez-le dans le champ du profil.</Text>
              </View>

              <Btn
                compact
                variant="soft"
                style={{ marginTop: 10 }}
                t="Ouvrir le portail gratuit Météo-France ↗"
                onPress={() => Linking.openURL('https://portail-api.meteofrance.fr/')}
              />
            </View>

            <View style={ui.card}>
              <Text style={ui.h3}>📶 2. Sorties hors-ligne vs données temporaires</Text>
              <Text style={[ui.mut, { marginTop: 6 }]}>
                <Text style={{ fontWeight: '700', color: THEME.text }}>📥 Vos sorties hors-ligne :</Text> ce sont les randonnées que vous avez choisi de sauvegarder avant de partir (tracé, dénivelé, météo du moment). Elles restent disponibles même sans aucun réseau en montagne.
              </Text>
              <Text style={[ui.mut, { marginTop: 8 }]}>
                <Text style={{ fontWeight: '700', color: THEME.text }}>🔄 Les données temporaires :</Text> pour économiser votre batterie et votre forfait 4G, Peak garde en mémoire pendant quelques heures la météo et la liste des sentiers déjà consultés. Le bouton « Rafraîchir les données » permet simplement de repartir sur des informations toutes neuves.
              </Text>
            </View>

            <View style={ui.card}>
              <Text style={ui.h3}>🗺️ 3. D’où viennent les informations ?</Text>
              <Text style={[ui.mut, { marginTop: 6 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Cartes, pentes & calcul d’itinéraire :</Text> IGN (Institut national de l’information géographique et forestière).
              </Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Sentiers balisés :</Text> OpenStreetMap & Waymarked Trails.
              </Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Météo en altitude & profils :</Text> Open-Meteo.
              </Text>
              <Text style={[ui.mut, { marginTop: 4 }]}>
                • <Text style={{ fontWeight: '700', color: THEME.text }}>Position GPS & SOS :</Text> puce GPS de votre téléphone (fonctionne même en mode avion / zone blanche).
              </Text>
            </View>

            <Btn style={{ marginTop: 8 }} t="J’ai compris, revenir au profil" onPress={() => setHelpOpen(false)} />
          </ScrollView>
        </View>
      </Modal>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 42,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  containerWide: {
    paddingHorizontal: 28,
    paddingTop: 32,
  },
  helpLinkBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: THEME.primarySoft,
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
    borderRadius: 12,
    padding: 12,
  },
  helpPageRoot: {
    flex: 1,
    backgroundColor: THEME.bg,
    paddingTop: Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : Platform.OS === 'ios' ? 48 : 0,
  },
  helpHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderColor: THEME.border,
    ...SHADOW,
  },
  backPill: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: THEME.primarySoft,
  },
  helpBody: {
    padding: 18,
    paddingBottom: 40,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  stepsBox: {
    marginTop: 10,
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  stepLine: {
    fontSize: 13,
    color: THEME.textSecondary,
    lineHeight: 19,
  },
});
