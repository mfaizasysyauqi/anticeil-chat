import React from 'react';
import { palette } from '../theme';

export function Sparkle({ x, y, size = 12, opacity = 1, rotation = 0, color = palette.cream }: SparkleProps) {
  const inner = size * 0.18;
  const d = [
    `M 0 ${-size}`,
    `Q ${inner} ${-inner} ${size} 0`,
    `Q ${inner} ${inner} 0 ${size}`,
    `Q ${-inner} ${inner} ${-size} 0`,
    `Q ${-inner} ${-inner} 0 ${-size}`,
    'Z',
  ].join(' ');

  return (
    <path
      d={d}
      transform={`translate(${x} ${y}) rotate(${rotation})`}
      fill={color}
      opacity={opacity}
    />
  );
}

export interface SparkleProps {
  x: number;
  y: number;
  size?: number;
  opacity?: number;
  rotation?: number;
  color?: string;
}
