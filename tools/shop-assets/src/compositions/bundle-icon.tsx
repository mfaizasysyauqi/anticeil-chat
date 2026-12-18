import React from 'react';
import { AbsoluteFill } from 'remotion';
import { CapybaraFace } from '../capybara/capybara-face';
import { OrangeSlice } from '../capybara/orange-slice';
import { Sparkle } from '../capybara/sparkle';
import { palette } from '../theme';

export function CapybaraBundleIcon() {
  return (
    <AbsoluteFill>
      <svg viewBox="0 0 512 512" width="100%" height="100%">
        <defs>
          <linearGradient id="bundle-bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.waterLight} />
            <stop offset="0.55" stopColor={palette.water} />
            <stop offset="1" stopColor={palette.cream} />
          </linearGradient>
        </defs>

        <rect x={16} y={16} width={480} height={480} rx={128} fill="url(#bundle-bg)" />
        <rect x={16} y={16} width={480} height={480} rx={128} fill="none" stroke={palette.cream} strokeWidth={6} opacity={0.8} />

        <ellipse cx={256} cy={404} rx={150} ry={34} fill={palette.waterDeep} opacity={0.22} />

        <ellipse cx={104} cy={372} rx={46} ry={19} fill={palette.leaf} transform="rotate(-18 104 372)" />
        <ellipse cx={138} cy={396} rx={34} ry={14} fill={palette.leafDark} opacity={0.75} transform="rotate(8 138 396)" />

        <CapybaraFace x={256} y={252} scale={1.18} blink={1} />
        <OrangeSlice x={390} y={148} radius={36} rotation={18} />

        <Sparkle x={118} y={132} size={14} opacity={0.9} />
        <Sparkle x={404} y={352} size={10} opacity={0.7} rotation={20} />
        <Sparkle x={330} y={96} size={8} opacity={0.6} />
      </svg>
    </AbsoluteFill>
  );
}
