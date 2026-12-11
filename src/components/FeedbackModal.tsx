import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  BETA_CONFIG,
  FeedbackCategory,
  FeedbackEntry,
  formatFeedbackReport,
  loadFeedbacks,
  markFeedbackSent,
  saveFeedbackLocal,
  trySendWebhook,
} from '../config';
import { formatAge } from '../geo';
import { THEME } from '../theme';
import { Banner, Btn, Pill, SegmentedTabs, SheetModal, ui } from './UI';

const QUICK_TAGS = [
  'Carte claire & fluide',
  'Carte lente / confuse',
  'Tracé & D+ fiables',
  'Tracé imprécis',
  'Météo / Risques utiles',
  'Suivi GPS efficace',
  'Manque carte 100 % hors-ligne',
  'Manque import GPX',
];

const CATEGORIES: { id: FeedbackCategory; label: string }[] = [
  { id: 'field', label: '🥾 Terrain' },
  { id: 'map', label: '🗺️ Carte' },
  { id: 'bug', label: '🐛 Bug' },
  { id: 'idea', label: '💡 Idée' },
];

type ContextProps = {
  screen: string;
  hikeName?: string;
  massif?: string;
  season?: string;
  hasGps: boolean;
  recordedKm?: number;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  testerName: string;
  context: ContextProps;
  initialCategory?: FeedbackCategory;
  onCountChange?: (count: number) => void;
};

export function FeedbackModal({
  visible,
  onClose,
  testerName,
  context,
  initialCategory = 'field',
  onCountChange,
}: Props) {
  const [mode, setMode] = useState<'new' | 'history'>('new');
  const [category, setCategory] = useState<FeedbackCategory>(initialCategory);
  const [rating, setRating] = useState(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const [name, setName] = useState(testerName);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [history, setHistory] = useState<FeedbackEntry[]>([]);

  useEffect(() => {
    if (visible) {
      setCategory(initialCategory);
      setName(testerName);
      setStatusMsg(null);
      loadFeedbacks().then((list) => {
        setHistory(list);
        onCountChange?.(list.length);
      });
    }
  }, [visible, initialCategory, testerName]);

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = async () => {
    if (!message.trim() && selectedTags.length === 0 && rating === 0) {
      setStatusMsg('Sélectionnez au moins une note, un point clé ou écrivez un court commentaire.');
      return;
    }

    setBusy(true);
    setStatusMsg(null);

    const entry: FeedbackEntry = {
      id: `fb:${Date.now()}`,
      createdAt: Date.now(),
      category,
      rating,
      tags: selectedTags,
      message: message.trim(),
      testerName: name.trim(),
      testerEmail: email.trim() || undefined,
      context: {
        ...context,
        platform: Platform.OS,
        version: BETA_CONFIG.appVersion,
      },
    };

    let nextList = await saveFeedbackLocal(entry);
    const sendRes = await trySendWebhook(entry);
    if (sendRes.ok) {
      nextList = await markFeedbackSent(entry.id);
    }
    setHistory(nextList);
    onCountChange?.(nextList.length);
    setBusy(false);

    if (sendRes.ok) {
      setRating(0);
      setSelectedTags([]);
      setMessage('');
      setStatusMsg('✓ Merci ! Ton avis a bien été envoyé par mail au support Peak.');
      return;
    }

    setStatusMsg(`⚠️ Envoi non abouti : ${sendRes.error || 'erreur inconnue'}`);
  };

  const handleRetrySend = async (item: FeedbackEntry) => {
    setBusy(true);
    setStatusMsg(null);
    const sendRes = await trySendWebhook(item);
    if (sendRes.ok) {
      const nextList = await markFeedbackSent(item.id);
      setHistory(nextList);
      setStatusMsg('✓ Avis envoyé au support Peak !');
    } else {
      setStatusMsg(`⚠️ Échec : ${sendRes.error || 'erreur inconnue'}`);
    }
    setBusy(false);
  };

  const handleExportAll = async () => {
    if (!history.length) return;
    const all = history.map(formatFeedbackReport).join('\n\n====================\n\n');
    await Share.share({ title: 'Tous les retours Peak Beta', message: all });
  };

  return (
    <SheetModal visible={visible} title="Test Beta · Donner mon avis" onClose={onClose}>
      <SegmentedTabs
        value={mode}
        onChange={setMode}
        items={[
          { key: 'new', label: 'Nouveau retour' },
          { key: 'history', label: `Mes retours (${history.length})` },
        ]}
      />

      {mode === 'new' ? (
        <View style={{ marginTop: 12 }}>
          {/* Category pills */}
          <Text style={ui.fieldLabel}>Sujet du retour</Text>
          <View style={s.wrapRow}>
            {CATEGORIES.map((c) => (
              <Pill
                key={c.id}
                label={c.label}
                active={category === c.id}
                onPress={() => setCategory(c.id)}
              />
            ))}
          </View>

          {/* 1-5 Star Rating */}
          <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Note rapide (facultatif)</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Pressable
                key={star}
                style={[s.starBtn, rating >= star && s.starBtnActive]}
                onPress={() => setRating(rating === star ? 0 : star)}
              >
                <Text style={{ fontSize: 18, color: rating >= star ? '#F59E0B' : THEME.textMuted }}>
                  {rating >= star ? '★' : '☆'}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Quick-tap hiker observations */}
          <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Points rapides (1 tap sur le terrain)</Text>
          <View style={s.wrapRow}>
            {QUICK_TAGS.map((tag) => (
              <Pill
                key={tag}
                label={tag}
                active={selectedTags.includes(tag)}
                onPress={() => toggleTag(tag)}
                style={{ paddingHorizontal: 10, paddingVertical: 5 }}
              />
            ))}
          </View>

          {/* Free text comment */}
          <Text style={[ui.fieldLabel, { marginTop: 12 }]}>Ton commentaire d’habitué</Text>
          <TextInput
            style={s.textarea}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            placeholder="Qu’est-ce qui t’a aidé, gêné ou manqué par rapport à tes habitudes en montagne ?"
            placeholderTextColor={THEME.textMuted}
            value={message}
            onChangeText={setMessage}
          />

          <Text style={[ui.fieldLabel, { marginTop: 10 }]}>Prénom / Pseudo (facultatif)</Text>
          <TextInput
            style={ui.input}
            value={name}
            onChangeText={setName}
            placeholder="Ex. Alex (Club alpin)"
            placeholderTextColor={THEME.textMuted}
          />

          <Text style={[ui.fieldLabel, { marginTop: 10 }]}>Ton email (facultatif, pour te répondre)</Text>
          <TextInput
            style={ui.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Ex. alex@mail.fr"
            placeholderTextColor={THEME.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {/* Auto-attached context preview */}
          <View style={s.ctxBox}>
            <Text style={{ fontSize: 11, color: THEME.textMuted, lineHeight: 16 }}>
              Contexte joint automatiquement : écran « {context.screen} »
              {context.hikeName ? ` · sortie « ${context.hikeName} »` : ''}
              {context.massif ? ` · ${context.massif}` : ''} · {Platform.OS} · v{BETA_CONFIG.appVersion}
            </Text>
          </View>

          {statusMsg && (
            <Banner tone={statusMsg.startsWith('✓') ? 'soft' : 'warn'}>{statusMsg}</Banner>
          )}

          <Btn
            style={{ marginTop: 8 }}
            loading={busy}
            t="📧 Envoyer mon avis au support"
            onPress={handleSubmit}
          />
        </View>
      ) : (
        <View style={{ marginTop: 12 }}>
          {history.length === 0 ? (
            <Text style={ui.mut}>
              Aucun retour enregistré pour l’instant. Tes notes sont sauvegardées même hors-ligne en montagne.
            </Text>
          ) : (
            <>
              <Btn
                compact
                variant="soft"
                t={`📤 Exporter tous mes retours (${history.length})`}
                style={{ marginBottom: 10 }}
                onPress={handleExportAll}
              />
              {history.map((item) => (
                <View key={item.id} style={s.histCard}>
                  <View style={ui.row}>
                    <Text style={{ fontWeight: '700', color: THEME.text, fontSize: 13 }}>
                      {CATEGORIES.find((c) => c.id === item.category)?.label}
                      {item.rating > 0 ? ` · ${item.rating}/5 ★` : ''}
                    </Text>
                    <Text style={{ fontSize: 11, color: THEME.textMuted }}>
                      {formatAge(item.createdAt)} {item.sentViaWebhook ? '· ✓ Envoyé' : ''}
                    </Text>
                  </View>
                  {item.tags.length > 0 && (
                    <Text style={{ fontSize: 12, color: THEME.primaryMid, marginTop: 4 }}>
                      {item.tags.join(' · ')}
                    </Text>
                  )}
                  {!!item.message && (
                    <Text style={{ fontSize: 13, color: THEME.textSecondary, marginTop: 4 }}>
                      {item.message}
                    </Text>
                  )}
                  <View style={{ flexDirection: 'row', gap: 14, marginTop: 6 }}>
                    {!item.sentViaWebhook && (
                      <Pressable onPress={() => handleRetrySend(item)}>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: THEME.primary }}>
                          ↻ Renvoyer au support
                        </Text>
                      </Pressable>
                    )}
                    <Pressable onPress={() => Share.share({ message: formatFeedbackReport(item) })}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: THEME.textSecondary }}>
                        Copier / Partager
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ))}
            </>
          )}
        </View>
      )}
    </SheetModal>
  );
}

const s = StyleSheet.create({
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  starBtn: {
    width: 40,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtnActive: {
    backgroundColor: '#FEF9C3',
    borderColor: '#FDE047',
  },
  textarea: {
    minHeight: 88,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 12,
    padding: 12,
    backgroundColor: THEME.surface,
    color: THEME.text,
    fontSize: 14,
  },
  ctxBox: {
    marginTop: 10,
    padding: 9,
    borderRadius: 10,
    backgroundColor: THEME.surfaceAlt,
  },
  histCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surfaceAlt,
    marginBottom: 8,
  },
});
