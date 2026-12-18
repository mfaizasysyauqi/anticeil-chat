import React from 'react';
import { useCurrentFrame } from 'remotion';
import { palette, loopProgress } from '../theme';

export function Bubbles({
  x,
  y,
  count = 5,
  period = 90,
  spreadX = 80,
  rise = 120,
  radius = 6,
  color = palette.waterLight,
}: BubblesProps) {
  const frame = useCurrentFrame();

  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const seed = ((i * 37) % 100) / 100;
        const t = loopProgress({ frame, period, offset: (i * period) / count });
        const bx = x + (seed - 0.5) * spreadX + Math.sin(t * Math.PI * 2 + seed * 6) * 10;
        const by = y - t * rise;
        const opacity = Math.sin(Math.PI * t) * 0.75;
        const r = radius * (0.55 + seed * 0.9);
        return (
          <g key={i} opacity={opacity}>
            <circle cx={bx} cy={by} r={r} fill={color} opacity={0.3} />
            <circle cx={bx} cy={by} r={r} fill="none" stroke={color} strokeWidth={1.5} opacity={0.7} />
            <circle cx={bx - r * 0.3} cy={by - r * 0.35} r={r * 0.3} fill="#FFFFFF" opacity={0.85} />
          </g>
        );
      })}
    </g>
  );
}

export interface BubblesProps {
  x: number;
  y: number;
  count?: number;
  period?: number;
  spreadX?: number;
  rise?: number;
  radius?: number;
  color?: string;
}
