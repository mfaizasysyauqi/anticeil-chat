import React from 'react';
import { useCurrentFrame } from 'remotion';
import { palette, loopProgress } from '../theme';

export function Ripples({
  x,
  y,
  count = 3,
  period = 60,
  stagger = 20,
  baseRadius = 20,
  spread = 60,
  color = palette.waterLight,
  strokeWidth = 4,
  squash = 0.42,
}: RipplesProps) {
  const frame = useCurrentFrame();

  return (
    <g>
      {Array.from({ length: count }, (_, i) => {
        const t = loopProgress({ frame, period, offset: i * stagger });
        const radius = baseRadius + t * spread;
        const opacity = Math.sin(Math.PI * t) * 0.55;
        return (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx={radius}
            ry={radius * squash}
            stroke={color}
            strokeWidth={strokeWidth}
            fill="none"
            opacity={opacity}
          />
        );
      })}
    </g>
  );
}

export interface RipplesProps {
  x: number;
  y: number;
  count?: number;
  period?: number;
  stagger?: number;
  baseRadius?: number;
  spread?: number;
  color?: string;
  strokeWidth?: number;
  squash?: number;
}
