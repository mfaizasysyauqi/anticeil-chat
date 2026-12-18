import React from 'react';
import { palette } from '../theme';

export function CapybaraFace({ x = 0, y = 0, scale = 1, blink = 1, tilt = 0 }: CapybaraFaceProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${tilt}) scale(${scale})`}>
      <ellipse cx={-84} cy={-42} rx={16} ry={18} fill={palette.furDark} />
      <ellipse cx={84} cy={-42} rx={16} ry={18} fill={palette.furDark} />
      <ellipse cx={-84} cy={-42} rx={7} ry={8.5} fill={palette.blush} opacity={0.75} />
      <ellipse cx={84} cy={-42} rx={7} ry={8.5} fill={palette.blush} opacity={0.75} />
      <rect x={-102} y={-70} width={204} height={150} rx={68} fill={palette.fur} />
      <rect x={-66} y={10} width={132} height={72} rx={36} fill={palette.muzzle} />
      <rect x={-27} y={20} width={54} height={27} rx={13} fill={palette.nose} />
      <path
        d="M -18 56 Q 0 66 18 56"
        stroke={palette.nose}
        strokeWidth={5}
        fill="none"
        strokeLinecap="round"
      />
      <g transform={`translate(-50 -16) scale(1 ${blink})`}>
        <ellipse rx={6.5} ry={8.5} fill={palette.ink} />
        <circle cx={-2} cy={-3} r={2.2} fill="#FFFFFF" opacity={0.9} />
      </g>
      <g transform={`translate(50 -16) scale(1 ${blink})`}>
        <ellipse rx={6.5} ry={8.5} fill={palette.ink} />
        <circle cx={-2} cy={-3} r={2.2} fill="#FFFFFF" opacity={0.9} />
      </g>
      <ellipse cx={-74} cy={34} rx={13} ry={7} fill={palette.blush} opacity={0.6} />
      <ellipse cx={74} cy={34} rx={13} ry={7} fill={palette.blush} opacity={0.6} />
      <path
        d="M -70 44 q -9 3 -15 0 M -70 52 q -9 3 -15 0 M 70 44 q 9 3 15 0 M 70 52 q 9 3 15 0"
        stroke={palette.furDark}
        strokeWidth={2.5}
        strokeLinecap="round"
        fill="none"
        opacity={0.65}
      />
    </g>
  );
}

export interface CapybaraFaceProps {
  x?: number;
  y?: number;
  scale?: number;
  blink?: number;
  tilt?: number;
}
