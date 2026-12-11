import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import { LB } from '../geo';
import { RISK_STYLES, SHADOW, SHADOW_LG, THEME } from '../theme';

export type Opt = [string, string];

export const RiskChip = ({ n, compact }: { n: number; compact?: boolean }) => {
  const safe = Math.max(1, Math.min(5, n));
  const st = RISK_STYLES[safe];
  return (
    <View style={[ui.chip, { backgroundColor: st.bg }, compact && { paddingHorizontal: 8, paddingVertical: 2 }]}>
      <View style={[ui.chipDot, { backgroundColor: st.dot }]} />
      <Text style={{ fontSize: compact ? 11 : 12, fontWeight: '700', color: st.fg }}>
        {LB[safe]}
      </Text>
    </View>
  );
};

export const Btn = ({
  t,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  compact,
  style,
}: {
  t: string;
  onPress: () => void;
  variant?: 'primary' | 'soft' | 'danger' | 'outline' | 'ghost';
  disabled?: boolean;
  loading?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) => {
  const bg =
    variant === 'primary'
      ? THEME.primary
      : variant === 'danger'
        ? THEME.danger
        : variant === 'soft'
          ? THEME.primarySoft
          : variant === 'outline'
            ? THEME.surface
            : 'transparent';

  const fg =
    variant === 'primary' || variant === 'danger'
      ? '#FFFFFF'
      : variant === 'soft' || variant === 'ghost'
        ? THEME.primary
        : THEME.text;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        ui.btn,
        compact && ui.btnCompact,
        { backgroundColor: bg },
        variant === 'outline' && { borderWidth: 1, borderColor: THEME.borderStrong },
        variant === 'soft' && { borderWidth: 1, borderColor: THEME.primarySoftBorder },
        pressed && !disabled && { opacity: 0.85, transform: [{ scale: 0.99 }] },
        (disabled || loading) && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <Text style={{ color: fg, fontWeight: '600', fontSize: compact ? 13 : 14 }} numberOfLines={1}>
          {t}
        </Text>
      )}
    </Pressable>
  );
};

export function Pill({
  label,
  active,
  onPress,
  style,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        ui.pill,
        style,
        active && { backgroundColor: THEME.primary, borderColor: THEME.primary },
        pressed && { opacity: 0.85 },
      ]}
    >
      <Text style={{ fontSize: 13, fontWeight: '600', color: active ? '#FFFFFF' : THEME.text }}>
        {label}
      </Text>
    </Pressable>
  );
}

export function SegmentedTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (k: T) => void;
}) {
  return (
    <View style={ui.segWrap}>
      {items.map((item) => {
        const active = item.key === value;
        return (
          <Pressable
            key={item.key}
            style={[ui.segBtn, active && ui.segBtnActive]}
            onPress={() => onChange(item.key)}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: active ? '700' : '500',
                color: active ? THEME.primary : THEME.textSecondary,
              }}
              numberOfLines={1}
            >
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Dropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Opt[];
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o[0] === value)?.[1] ?? '';

  return (
    <View style={{ marginVertical: 6 }}>
      <Text style={ui.fieldLabel}>{label}</Text>
      <Pressable style={ui.input} onPress={() => setOpen(true)}>
        <Text style={{ color: THEME.text, fontSize: 14, fontWeight: '500' }}>{cur}</Text>
        <Text style={{ color: THEME.textMuted, fontSize: 12 }}>▾</Text>
      </Pressable>
      <Modal transparent animationType="fade" visible={open} onRequestClose={() => setOpen(false)}>
        <Pressable style={ui.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={ui.modalMenu}>
            <Text style={ui.modalTitle}>{label}</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {options.map((o) => {
                const selected = o[0] === value;
                return (
                  <Pressable
                    key={o[0]}
                    style={[ui.modalOpt, selected && { backgroundColor: THEME.primarySoft }]}
                    onPress={() => {
                      onChange(o[0]);
                      setOpen(false);
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: selected ? '700' : '500',
                        color: selected ? THEME.primary : THEME.text,
                      }}
                    >
                      {o[1]}
                    </Text>
                    {selected && <Text style={{ color: THEME.primary, fontWeight: '700' }}>✓</Text>}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function SheetModal({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onClose}>
      <Pressable style={ui.sheetBackdrop} onPress={onClose}>
        <Pressable style={ui.sheetCard} onPress={(e) => e.stopPropagation()}>
          <View style={ui.sheetHeader}>
            <Text style={ui.h3}>{title}</Text>
            <Pressable onPress={onClose} style={ui.closeBtn}>
              <Text style={{ color: THEME.textSecondary, fontWeight: '700', fontSize: 14 }}>✕</Text>
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 520 }}>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function Section({
  title,
  pre,
  defaultOpen = false,
  children,
}: {
  title: string;
  pre?: React.ReactNode;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [o, setO] = useState(defaultOpen);
  return (
    <View style={ui.card}>
      <Pressable style={ui.row} onPress={() => setO(!o)}>
        <Text style={ui.cardTitle}>{title}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {typeof pre === 'string' ? <Text style={ui.mut}>{pre}</Text> : pre}
          <Text style={{ color: THEME.textMuted }}>{o ? '▴' : '▾'}</Text>
        </View>
      </Pressable>
      {o && <View style={{ marginTop: 12 }}>{children}</View>}
    </View>
  );
}

export const Banner = ({
  tone = 'warn',
  children,
}: {
  tone?: 'warn' | 'danger' | 'info' | 'soft';
  children: React.ReactNode;
}) => {
  const bg =
    tone === 'danger'
      ? THEME.dangerBg
      : tone === 'info'
        ? THEME.infoBg
        : tone === 'soft'
          ? THEME.primarySoft
          : THEME.warnBg;
  const border =
    tone === 'danger'
      ? THEME.dangerBorder
      : tone === 'info'
        ? THEME.infoBorder
        : tone === 'soft'
          ? THEME.primarySoftBorder
          : THEME.warnBorder;
  const fg =
    tone === 'danger'
      ? THEME.dangerText
      : tone === 'info'
        ? THEME.infoText
        : tone === 'soft'
          ? THEME.primary
          : THEME.warnText;

  return (
    <View style={[ui.banner, { backgroundColor: bg, borderColor: border }]}>
      <Text style={{ color: fg, fontSize: 13, lineHeight: 19, fontWeight: '500' }}>{children}</Text>
    </View>
  );
};

export const StatItem = ({ value, label }: { value: string; label: string }) => (
  <View style={{ alignItems: 'center', flex: 1 }}>
    <Text style={{ fontSize: 16, fontWeight: '800', color: THEME.text }}>{value}</Text>
    <Text style={{ fontSize: 11, color: THEME.textMuted, marginTop: 2 }}>{label}</Text>
  </View>
);

export const ui = StyleSheet.create({
  card: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    padding: 16,
    marginVertical: 6,
    ...SHADOW,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  h1: { fontSize: 26, fontWeight: '800', color: THEME.text, letterSpacing: -0.4 },
  h2: { fontSize: 20, fontWeight: '800', color: THEME.text, letterSpacing: -0.3 },
  h3: { fontSize: 16, fontWeight: '700', color: THEME.text },
  cardTitle: { fontSize: 15, fontWeight: '700', color: THEME.text },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: THEME.textSecondary, marginBottom: 5 },
  mut: { color: THEME.textSecondary, fontSize: 13, lineHeight: 19 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  chipDot: { width: 7, height: 7, borderRadius: 4 },
  btn: {
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  btnCompact: { height: 38, borderRadius: 10, paddingHorizontal: 12 },
  pill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: THEME.border,
    backgroundColor: THEME.surface,
  },
  segWrap: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceAlt,
    borderRadius: 12,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  segBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  segBtnActive: {
    backgroundColor: THEME.surface,
    ...SHADOW,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderColor: THEME.borderStrong,
    borderRadius: 12,
    paddingHorizontal: 13,
    backgroundColor: THEME.surface,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    color: THEME.text,
    fontSize: 14,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalMenu: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    padding: 12,
    ...SHADOW_LG,
  },
  modalTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: THEME.textSecondary,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  modalOpt: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheetCard: {
    width: '100%',
    maxWidth: 560,
    backgroundColor: THEME.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
    ...SHADOW_LG,
  },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: THEME.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginVertical: 6,
  },
});
