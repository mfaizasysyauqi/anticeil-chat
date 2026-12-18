import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Ripples } from '../capybara/ripples';
import { Sparkle } from '../capybara/sparkle';
import { palette, loopProgress } from '../theme';

const DROPLETS = [
  { x: 78, y: 330, delay: 0, size: 1.1 },
  { x: 138, y: 392, delay: 22, size: 0.85 },
  { x: 214, y: 424, delay: 45, size: 1.2 },
  { x: 300, y: 428, delay: 12, size: 0.95 },
  { x: 380, y: 402, delay: 34, size: 1.05 },
  { x: 434, y: 338, delay: 56, size: 0.8 },
  { x: 458, y: 252, delay: 18, size: 0.9 },
  { x: 58, y: 238, delay: 40, size: 0.85 },
  { x: 114, y: 156, delay: 64, size: 0.75 },
  { x: 400, y: 148, delay: 8, size: 0.75 },
];

const SPARKLES = [
  { x: 256, y: 56, phase: 0, size: 13, color: palette.orangeLight },
  { x: 78, y: 196, phase: 1.3, size: 10, color: palette.cream },
  { x: 434, y: 198, phase: 2.1, size: 10, color: palette.cream },
  { x: 116, y: 432, phase: 0.7, size: 9, color: palette.orangeLight },
  { x: 396, y: 432, phase: 1.8, size: 9, color: palette.orangeLight },
  { x: 256, y: 478, phase: 2.6, size: 11, color: palette.cream },
];

const PETALS = [
  { x: 178, delay: 8 },
  { x: 318, delay: 38 },
  { x: 246, delay: 62 },
  { x: 404, delay: 20 },
];

export function CapybaraSplashFx() {
  const frame = useCurrentFrame();
  const rotation = frame * 4;

  return (
    <AbsoluteFill>
      <svg viewBox="0 0 512 512" width="100%" height="100%">
        <circle
          cx={256}
          cy={286}
          r={196}
          fill="none"
          stroke={palette.waterDeep}
          strokeWidth={3}
          strokeDasharray="10 24"
          opacity={0.32}
          transform={`rotate(${rotation} 256 286)`}
        />
        <circle
          cx={256}
          cy={286}
          r={172}
          fill="none"
          stroke={palette.cream}
          strokeWidth={2}
          strokeDasharray="4 18"
          opacity={0.7}
          transform={`rotate(${-rotation * 1.5} 256 286)`}
        />

        <Ripples x={256} y={444} count={4} baseRadius={26} spread={72} squash={0.35} strokeWidth={5} color={palette.waterDeep} />

        {PETALS.map((petal, i) => {
          const t = loopProgress({ frame, period: 90, offset: petal.delay });
          const opacity = Math.sin(Math.PI * t) * 0.9;
          const x = petal.x + Math.sin(t * Math.PI * 2 + i) * 14;
          const y = 434 - t * 176;
          return (
            <ellipse
              key={i}
              cx={x}
              cy={y}
              rx={8}
              ry={4}
              fill={palette.orange}
              opacity={opacity}
              transform={`rotate(${t * 180 + i * 40} ${x} ${y})`}
            />
          );
        })}

        {DROPLETS.map((drop, i) => {
          const t = loopProgress({ frame, period: 90, offset: drop.delay });
          const opacity = Math.sin(Math.PI * t) * 0.9;
          const x = drop.x + Math.sin(t * Math.PI * 2) * 6;
          const y = drop.y - t * 74;
          const scale = (0.55 + Math.sin(Math.PI * t) * 0.55) * drop.size;
          return (
            <g key={i} opacity={opacity} transform={`translate(${x} ${y}) scale(${scale})`}>
              <path
                d="M 0 -20 C 9 -7 13 2 13 8 A 13 13 0 0 1 -13 8 C -13 2 -9 -7 0 -20 Z"
                fill={palette.waterLight}
                stroke={palette.waterDeep}
                strokeWidth={2.5}
              />
              <circle cx={-4.5} cy={5} r={2.8} fill="#FFFFFF" opacity={0.95} />
            </g>
          );
        })}

        {SPARKLES.map((spot, i) => {
          const pulse = 0.5 + 0.5 * Math.sin((2 * Math.PI * frame) / 45 + spot.phase);
          return (
            <Sparkle
              key={i}
              x={spot.x}
              y={spot.y}
              size={spot.size * (0.7 + pulse * 0.5)}
              opacity={0.3 + pulse * 0.6}
              rotation={frame * 2 + i * 30}
              color={spot.color}
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
}
