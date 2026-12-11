import React from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { BETA_CONFIG } from '../config';
import { THEME } from '../theme';
import { PeakLogo } from './PeakLogo';
import { Btn, SheetModal, ui } from './UI';

type Props = {
  visible: boolean;
  onClose: () => void;
};

function detectPlatformHint(): 'ios' | 'android' | 'desktop' {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function InstallAppModal({ visible, onClose }: Props) {
  const hint = detectPlatformHint();

  const handleDownloadApk = () => {
    const url = BETA_CONFIG.androidApkUrl;
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const a = document.createElement('a');
      a.href = url;
      a.download = 'peak-beta.apk';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      return;
    }
    Linking.openURL(`https://peak.clip-web.fr${url}`);
  };

  const androidBlock = (
    <View style={[s.box, hint === 'android' && s.boxHighlight]}>
      <View style={ui.row}>
        <Text style={ui.cardTitle}>🤖 Android — Application native (.apk)</Text>
        <View style={s.badge}>
          <Text style={s.badgeText}>v{BETA_CONFIG.appVersion}</Text>
        </View>
      </View>
      <Text style={[ui.mut, { marginTop: 4 }]}>
        Installe la vraie application Peak directement sur ton téléphone Android (GPS haute précision + boussole).
      </Text>
      <Btn
        style={{ marginTop: 12 }}
        t="⬇️ Télécharger l’app Android (peak-beta.apk)"
        onPress={handleDownloadApk}
      />
      <View style={s.steps}>
        <Text style={s.step}>1. Ouvre le fichier <Text style={s.bold}>peak-beta.apk</Text> une fois téléchargé.</Text>
        <Text style={s.step}>2. Si Android demande l’autorisation (« Sources inconnues »), active-la pour ton navigateur.</Text>
        <Text style={s.step}>3. Appuie sur <Text style={s.bold}>Installer</Text> : l’icône Peak apparaît sur ton téléphone !</Text>
      </View>
    </View>
  );

  const iosBlock = (
    <View style={[s.box, hint === 'ios' && s.boxHighlight]}>
      <View style={ui.row}>
        <Text style={ui.cardTitle}>🍎 iPhone / iPad — Application Web (Safari)</Text>
        <View style={[s.badge, { backgroundColor: THEME.surfaceAlt, borderColor: THEME.border }]}>
          <Text style={[s.badgeText, { color: THEME.textSecondary }]}>Gratuit</Text>
        </View>
      </View>
      <Text style={[ui.mut, { marginTop: 4 }]}>
        Installe Peak en plein écran avec son icône sur ton écran d’accueil iPhone, sans passer par l’App Store :
      </Text>
      <View style={s.steps}>
        <Text style={s.step}>1. Ouvre <Text style={s.bold}>peak.clip-web.fr</Text> dans <Text style={s.bold}>Safari</Text>.</Text>
        <Text style={s.step}>2. Touche le bouton <Text style={s.bold}>Partager</Text> (carré avec flèche vers le haut) en bas.</Text>
        <Text style={s.step}>3. Choisis <Text style={s.bold}>« Sur l’écran d’accueil »</Text> puis <Text style={s.bold}>Ajouter</Text>.</Text>
      </View>
    </View>
  );

  return (
    <SheetModal visible={visible} title="Installer Peak sur mobile" onClose={onClose}>
      <View style={{ marginBottom: 14 }}>
        <PeakLogo size={40} withWordmark subtitle="APPLICATION MONTAGNE & NAVIGATION IGN" />
      </View>

      {hint === 'ios' ? (
        <>
          {iosBlock}
          {androidBlock}
        </>
      ) : (
        <>
          {androidBlock}
          {iosBlock}
        </>
      )}

      <Btn variant="outline" compact style={{ marginTop: 6 }} t="Fermer" onPress={onClose} />
    </SheetModal>
  );
}

const s = StyleSheet.create({
  box: {
    backgroundColor: THEME.surfaceAlt,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  boxHighlight: {
    backgroundColor: THEME.primarySoft,
    borderColor: THEME.primarySoftBorder,
  },
  badge: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: THEME.primarySoftBorder,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: THEME.primary,
  },
  steps: {
    marginTop: 10,
    gap: 4,
  },
  step: {
    fontSize: 12,
    color: THEME.textSecondary,
    lineHeight: 18,
  },
  bold: {
    fontWeight: '700',
    color: THEME.text,
  },
});
