import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { Bubbles } from '../capybara/bubbles';
import { OrangeSlice } from '../capybara/orange-slice';
import { palette, bob } from '../theme';

export function CapybaraEarDeco() {
  const frame = useCurrentFrame();
  const wiggle = bob({ frame, amplitude: 7, period: 45 });
  const orangeFloat = bob({ frame, amplitude: 9, period: 45, phase: Math.PI / 3 });
  const pawFloat = bob({ frame, amplitude: 4, period: 45, phase: Math.PI });

  return (
    <AbsoluteFill>
      <svg viewBox="0 0 512 512" width="100%" height="100%">
        <Bubbles x={104} y={396} count={4} spreadX={70} rise={120} radius={6} />

        <g transform={`translate(150 132) rotate(${-26 + wiggle}) scale(1.22)`}>
          <ellipse rx={40} ry={52} fill={palette.fur} />
          <ellipse rx={18} ry={28} fill={palette.blush} opacity={0.8} />
        </g>
        <g transform={`translate(362 132) rotate(${26 - wiggle}) scale(1.22)`}>
          <ellipse rx={40} ry={52} fill={palette.fur} />
          <ellipse rx={18} ry={28} fill={palette.blush} opacity={0.8} />
        </g>

        <g transform={`translate(256 96) translate(0 ${orangeFloat})`}>
          <OrangeSlice radius={30} rotation={orangeFloat * 0.8} />
        </g>

        <g transform={`translate(186 408) translate(0 ${pawFloat})`}>
          <ellipse rx={30} ry={24} fill={palette.fur} />
          <ellipse cx={-15} cy={-19} rx={8} ry={9} fill={palette.furLight} />
          <ellipse cx={0} cy={-23} rx={8} ry={9} fill={palette.furLight} />
          <ellipse cx={15} cy={-19} rx={8} ry={9} fill={palette.furLight} />
          <ellipse rx={14} ry={9} fill={palette.blush} opacity={0.7} />
        </g>
        <g transform={`translate(326 408) translate(0 ${-pawFloat})`}>
          <ellipse rx={30} ry={24} fill={palette.fur} />
          <ellipse cx={-15} cy={-19} rx={8} ry={9} fill={palette.furLight} />
          <ellipse cx={0} cy={-23} rx={8} ry={9} fill={palette.furLight} />
          <ellipse cx={15} cy={-19} rx={8} ry={9} fill={palette.furLight} />
          <ellipse rx={14} ry={9} fill={palette.blush} opacity={0.7} />
        </g>
      </svg>
    </AbsoluteFill>
  );
}
