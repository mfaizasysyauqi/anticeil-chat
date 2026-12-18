import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CapybaraFace } from '../capybara/capybara-face';
import { OrangeSlice } from '../capybara/orange-slice';
import { Sparkle } from '../capybara/sparkle';
import { WaveLines } from '../capybara/wave-lines';
import { roundedRectPath } from '../capybara/shapes';
import { palette, blinkScale, bob } from '../theme';

export function CapybaraRiverPlate() {
  const frame = useCurrentFrame();
  const blink = blinkScale({ frame, every: 48, offset: 12 });
  const headFloat = bob({ frame, amplitude: 2.5, period: 45 });
  const orangeFloat = bob({ frame, amplitude: 6, period: 45, phase: Math.PI / 2 });
  const leafFloat = bob({ frame, amplitude: 4, period: 45, phase: Math.PI });

  const pill = roundedRectPath({ x: 6, y: 6, width: 756, height: 180, radius: 90 });

  return (
    <AbsoluteFill>
      <svg viewBox="0 0 768 192" width="100%" height="100%">
        <defs>
          <linearGradient id="plate-water" x1="0" y1="0" x2="1" y2="0.6">
            <stop offset="0" stopColor={palette.water} />
            <stop offset="0.55" stopColor={palette.waterLight} />
            <stop offset="1" stopColor={palette.waterDeep} />
          </linearGradient>
          <mask id="plate-mask">
            <path d={pill} fill="#FFF" />
          </mask>
        </defs>

        <g mask="url(#plate-mask)">
          <rect width={768} height={192} fill="url(#plate-water)" />
          <WaveLines y={64} width={768} color={palette.cream} opacity={0.55} speed={2} />
          <WaveLines y={112} width={768} color={palette.waterDeep} opacity={0.35} speed={1.5} wavelength={90} />
          <WaveLines y={150} width={768} color={palette.cream} opacity={0.4} speed={2.5} wavelength={75} />
        </g>
        <path d={pill} fill="none" stroke={palette.cream} strokeWidth={4} opacity={0.6} />

        <g transform={`translate(118 108) translate(0 ${headFloat})`}>
          <CapybaraFace scale={0.46} blink={blink} />
        </g>
        <ellipse cx={118} cy={146} rx={54} ry={10} stroke={palette.cream} strokeWidth={3} fill="none" opacity={0.55} />

        <g transform={`translate(668 70) translate(0 ${leafFloat})`}>
          <ellipse rx={38} ry={16} fill={palette.leaf} />
          <ellipse cx={-10} cy={-6} rx={10} ry={5} fill={palette.leafDark} opacity={0.4} />
          <path d="M -30 0 L 30 -6" stroke={palette.leafDark} strokeWidth={3} strokeLinecap="round" />
        </g>
        <g transform={`translate(612 136) translate(0 ${orangeFloat})`}>
          <OrangeSlice radius={22} rotation={orangeFloat} />
        </g>

        <Sparkle x={720} y={140} size={9} opacity={0.5 + 0.4 * Math.sin((Math.PI * frame) / 45)} />
        <Sparkle x={540} y={52} size={7} opacity={0.4 + 0.3 * Math.sin((Math.PI * frame) / 45 + 1)} />
      </svg>
    </AbsoluteFill>
  );
}
