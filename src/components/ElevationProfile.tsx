import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline, Text as SText } from 'react-native-svg';
import { COLORS } from '../geo';

type Props = {
  prof: number[];
  profDist: number[];
  km: number;
  progressRatio?: number | null; // 0..1 live position on trail
};

export function ElevationProfile({ prof, profDist, km, progressRatio }: Props) {
  if (!prof.length || prof.every((v) => v === 0)) {
    return (
      <View style={{ paddingVertical: 10 }}>
        <Text style={{ color: COLORS.mut, fontSize: 13 }}>
          Profil altimétrique indisponible pour cet itinéraire.
        </Text>
      </View>
    );
  }

  const W = 320;
  const H = 108;
  const padL = 36;
  const padR = 10;
  const padT = 14;
  const padB = 22;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const minA = Math.min(...prof);
  const maxA = Math.max(...prof);
  const span = Math.max(50, maxA - minA);
  const midA = Math.round((minA + maxA) / 2);

  const toX = (idx: number) => {
    if (profDist.length === prof.length && km > 0) {
      return padL + Math.min(1, profDist[idx] / km) * plotW;
    }
    return padL + (idx / Math.max(1, prof.length - 1)) * plotW;
  };
  const toY = (alt: number) => padT + plotH - ((alt - minA) / span) * plotH;

  const linePoints = prof.map((alt, i) => `${toX(i).toFixed(1)},${toY(alt).toFixed(1)}`).join(' ');
  const areaPoints =
    `${padL},${padT + plotH} ${linePoints} ${(padL + plotW).toFixed(1)},${padT + plotH}`;

  let userMarker: { x: number; y: number; alt: number } | null = null;
  if (typeof progressRatio === 'number' && progressRatio >= 0 && progressRatio <= 1) {
    const idx = Math.round(progressRatio * (prof.length - 1));
    userMarker = { x: toX(idx), y: toY(prof[idx]), alt: prof[idx] };
  }

  return (
    <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
      {/* Horizontal elevation gridlines */}
      <Line x1={padL} y1={padT} x2={W - padR} y2={padT} stroke="#dce6e0" strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={padL} y1={padT + plotH / 2} x2={W - padR} y2={padT + plotH / 2} stroke="#e6eee9" strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="#cbd8d1" strokeWidth={1} />

      {/* Altitude labels */}
      <SText x={padL - 4} y={padT + 4} fontSize={9} fill={COLORS.mut} textAnchor="end">
        {maxA} m
      </SText>
      <SText x={padL - 4} y={padT + plotH / 2 + 3} fontSize={9} fill={COLORS.mut} textAnchor="end">
        {midA} m
      </SText>
      <SText x={padL - 4} y={padT + plotH + 3} fontSize={9} fill={COLORS.mut} textAnchor="end">
        {minA} m
      </SText>

      {/* Distance labels */}
      <SText x={padL} y={H - 5} fontSize={9} fill={COLORS.mut}>
        0 km
      </SText>
      <SText x={padL + plotW / 2} y={H - 5} fontSize={9} fill={COLORS.mut} textAnchor="middle">
        {(km / 2).toFixed(1)} km
      </SText>
      <SText x={W - padR} y={H - 5} fontSize={9} fill={COLORS.mut} textAnchor="end">
        {km.toFixed(1)} km
      </SText>

      {/* Filled elevation area & stroke */}
      <Polygon points={areaPoints} fill="rgba(36,107,83,0.16)" />
      <Polyline points={linePoints} fill="none" stroke={COLORS.acc} strokeWidth={2.5} strokeLinejoin="round" />

      {/* Live GPS user marker projected on profile */}
      {userMarker && (
        <>
          <Line
            x1={userMarker.x}
            y1={padT}
            x2={userMarker.x}
            y2={padT + plotH}
            stroke="#1a73e8"
            strokeWidth={1.2}
            strokeDasharray="3 2"
          />
          <Circle cx={userMarker.x} cy={userMarker.y} r={5} fill="#1a73e8" stroke="#fff" strokeWidth={2} />
        </>
      )}
    </Svg>
  );
}
