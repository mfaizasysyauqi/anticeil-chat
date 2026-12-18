import React from 'react';
import { useCurrentFrame } from 'remotion';

export function WaveLines({
  y,
  width,
  amplitude = 8,
  wavelength = 60,
  speed = 2,
  color,
  opacity = 0.5,
  strokeWidth = 4,
}: WaveLinesProps) {
  const frame = useCurrentFrame();
  const offset = (frame * speed) % wavelength;
  const d = buildWavePath({ width: width + wavelength * 2, y, amplitude, wavelength });

  return (
    <path
      d={d}
      transform={`translate(${-wavelength - offset} 0)`}
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      fill="none"
      opacity={opacity}
    />
  );
}

function buildWavePath({ width, y, amplitude, wavelength }: BuildWavePathOptions): string {
  const half = wavelength / 2;
  const quarter = wavelength / 4;
  let d = `M 0 ${y}`;
  for (let x = 0; x < width; x += wavelength) {
    d += ` q ${quarter} ${-amplitude} ${half} 0 q ${quarter} ${amplitude} ${half} 0`;
  }
  return d;
}

export interface WaveLinesProps {
  y: number;
  width: number;
  amplitude?: number;
  wavelength?: number;
  speed?: number;
  color: string;
  opacity?: number;
  strokeWidth?: number;
}

interface BuildWavePathOptions {
  width: number;
  y: number;
  amplitude: number;
  wavelength: number;
}
