import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Configuration Beta / Tests Utilisateurs — Peak
 * Les avis sont envoyés directement au support via le script PHP PHPMailer hébergé sur Hostinger.
 */
export const BETA_CONFIG = {
  appVersion: '1.0.0-beta.1',
  feedbackEmail: '', // Optionnel (non utilisé tant que l'API serveur est configurée)
  feedbackWebhookUrl: 'https://peak.clip-web.fr/api/feedback.php',
  androidApkUrl: '/peak-beta.apk',
};

export type FeedbackCategory = 'bug' | 'map' | 'field' | 'idea';

export type FeedbackEntry = {
  id: string;
  createdAt: number;
  category: FeedbackCategory;
  rating: number; // 0 = non renseigné, 1..5
  tags: string[];
  message: string;
  testerName: string;
  testerEmail?: string;
  context: {
    screen: string;
    hikeName?: string;
    massif?: string;
    season?: string;
    platform: string;
    version: string;
    hasGps: boolean;
    recordedKm?: number;
  };
  sentViaWebhook?: boolean;
};

const STORAGE_KEY = 'peak:beta_feedbacks_v1';

export async function loadFeedbacks(): Promise<FeedbackEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export async function saveFeedbackLocal(entry: FeedbackEntry): Promise<FeedbackEntry[]> {
  const existing = await loadFeedbacks();
  const next = [entry, ...existing].slice(0, 100);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export async function markFeedbackSent(id: string): Promise<FeedbackEntry[]> {
  const existing = await loadFeedbacks();
  const next = existing.map((e) => (e.id === id ? { ...e, sentViaWebhook: true } : e));
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function formatFeedbackReport(entry: FeedbackEntry): string {
  const catLabels: Record<FeedbackCategory, string> = {
    bug: '🐛 Bug',
    map: '🗺️ Carte / Itinéraire',
    field: '🥾 Retour terrain',
    idea: '💡 Suggestion',
  };
  const date = new Date(entry.createdAt).toLocaleString('fr-FR');
  const lines = [
    `[PEAK BETA ${entry.context.version}] ${catLabels[entry.category]}`,
    `Date : ${date}`,
    entry.testerName ? `Testeur : ${entry.testerName}` : '',
    entry.rating > 0 ? `Note : ${'★'.repeat(entry.rating)}${'☆'.repeat(5 - entry.rating)} (${entry.rating}/5)` : '',
    entry.tags.length ? `Points relevés : ${entry.tags.join(' · ')}` : '',
    entry.message ? `\nCommentaire :\n${entry.message}` : '',
    `\n--- Contexte auto ---`,
    `Écran : ${entry.context.screen} · Plateforme : ${entry.context.platform}`,
    entry.context.hikeName ? `Sortie : ${entry.context.hikeName}` : '',
    entry.context.massif ? `Zone : ${entry.context.massif} · Saison : ${entry.context.season ?? 'ete'}` : '',
    `GPS actif : ${entry.context.hasGps ? 'Oui' : 'Non'}${entry.context.recordedKm ? ` · Trace : ${entry.context.recordedKm} km` : ''}`,
  ];
  return lines.filter(Boolean).join('\n');
}

/** Sends feedback to the support PHP endpoint (or configured webhook) and returns clear status. */
export async function trySendWebhook(entry: FeedbackEntry): Promise<{ ok: boolean; error?: string }> {
  let url = BETA_CONFIG.feedbackWebhookUrl.trim();
  if (!url) return { ok: false, error: 'Aucun serveur d’envoi configuré.' };

  // When running on the hosted web domain itself, use relative /api/feedback.php to avoid any CORS mismatch
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.location?.hostname?.includes('clip-web.fr')
  ) {
    url = '/api/feedback.php';
  }

  const isDiscord = url.includes('discord.com/api/webhooks') || url.includes('discordapp.com/api/webhooks');
  const payload = isDiscord
    ? { content: '```\n' + formatFeedbackReport(entry).slice(0, 1900) + '\n```' }
    : { ...entry, formatted: formatFeedbackReport(entry) };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      const text = await res.text();
      let parsed: any = null;
      try {
        parsed = JSON.parse(text);
      } catch {}

      if (!res.ok) {
        return {
          ok: false,
          error: parsed?.error || `Erreur serveur HTTP ${res.status} (vérifie que /api/feedback.php et config.php sont bien en ligne).`,
        };
      }
      if (parsed && parsed.ok === false) {
        return { ok: false, error: parsed.error || 'Refusé par le serveur.' };
      }
      return { ok: true };
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {
      ok: false,
      error: 'Connexion impossible (hors-ligne ou serveur injoignable). Ton avis est sauvegardé dans « Mes retours » pour le renvoyer plus tard.',
    };
  }
}
