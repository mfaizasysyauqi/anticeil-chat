import React from 'react';
import { palette } from '../theme';

export function OrangeSlice({ x = 0, y = 0, radius = 30, rotation = 0 }: OrangeSliceProps) {
  const segments = 8;
  const inner = radius * 0.74;
  const wedges = Array.from({ length: segments }, (_, i) => {
    const start = (i * 2 * Math.PI) / segments + 0.08;
    const end = ((i + 1) * 2 * Math.PI) / segments - 0.08;
    const x1 = Math.cos(start) * inner;
    const y1 = Math.sin(start) * inner;
    const x2 = Math.cos(end) * inner;
    const y2 = Math.sin(end) * inner;
    return `M 0 0 L ${x1} ${y1} A ${inner} ${inner} 0 0 1 ${x2} ${y2} Z`;
  });

  return (
    <g transform={`translate(${x} ${y}) rotate(${rotation})`}>
      <circle r={radius} fill={palette.orange} />
      <circle r={radius * 0.86} fill={palette.orangeLight} />
      {wedges.map((d, i) => (
        <path key={i} d={d} fill={palette.orange} opacity={0.92} />
      ))}
      <circle r={radius * 0.13} fill={palette.cream} />
    </g>
  );
}

export interface OrangeSliceProps {
  x?: number;
  y?: number;
  radius?: number;
  rotation?: number;
}
