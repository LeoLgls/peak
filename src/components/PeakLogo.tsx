import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { THEME } from '../theme';

type Props = {
  size?: number;
  withWordmark?: boolean;
  subtitle?: string;
};

/**
 * Custom Peak vector brand emblem:
 * Deep alpine emerald badge, layered twin mountain summits, snow ridge highlight,
 * golden rising sun / compass accent, and subtle winding trail curve.
 */
export function PeakLogo({ size = 34, withWordmark = false, subtitle }: Props) {
  return (
    <View style={s.wrap}>
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id="peakBg" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#0D3B2B" />
            <Stop offset="100%" stopColor="#1B6B4A" />
          </LinearGradient>
          <LinearGradient id="peakFront" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" />
            <Stop offset="100%" stopColor="#D1FAE5" />
          </LinearGradient>
        </Defs>

        {/* Rounded Alpine Badge */}
        <Rect x="2" y="2" width="60" height="60" rx="16" fill="url(#peakBg)" />

        {/* Golden Sun / Compass Accent */}
        <Circle cx="44" cy="19" r="5" fill="#FBBF24" />

        {/* Rear Secondary Ridge */}
        <Path
          d="M10 49 L25 26 L36 42 L44 31 L55 49 Z"
          fill="#34D399"
          opacity={0.42}
        />

        {/* Main Alpine Summit */}
        <Path
          d="M11 50 L30 16 L49 50 Z"
          fill="url(#peakFront)"
        />

        {/* Right Shaded Face of Summit for 3D Alpine Depth */}
        <Path
          d="M30 16 L36 33 L30 30 L26 36 L30 16 Z"
          fill="#FFFFFF"
        />
        <Path
          d="M30 16 L49 50 L33 50 L36 33 Z"
          fill="#0F5132"
          opacity={0.22}
        />

        {/* Winding Trail Path at the Base */}
        <Path
          d="M20 50 Q28 43 32 45 Q36 47 41 42"
          fill="none"
          stroke="#0D3B2B"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </Svg>

      {withWordmark && (
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
            <Text style={s.wordmark}>PEAK</Text>
            <View style={s.dot} />
          </View>
          {subtitle ? <Text style={s.sub}>{subtitle}</Text> : null}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  wordmark: {
    fontSize: 19,
    fontWeight: '900',
    color: THEME.primary,
    letterSpacing: 1.4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#F59E0B',
  },
  sub: {
    fontSize: 10,
    fontWeight: '600',
    color: THEME.textMuted,
    letterSpacing: 0.4,
    marginTop: -2,
  },
});
