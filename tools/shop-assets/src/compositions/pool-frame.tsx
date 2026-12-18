import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { CapybaraFace } from '../capybara/capybara-face';
import { OrangeSlice } from '../capybara/orange-slice';
import { Ripples } from '../capybara/ripples';
import { Sparkle } from '../capybara/sparkle';
import { WaveLines } from '../capybara/wave-lines';
import { roundedRectPath } from '../capybara/shapes';
import { palette, blinkScale, bob } from '../theme';

export function CapybaraPoolFrame() {
  const frame = useCurrentFrame();
  const blink = blinkScale({ frame, every: 54 });
  const headFloat = bob({ frame, amplitude: 3, period: 45 });
  const orangeA = bob({ frame, amplitude: 8, period: 45 });
  const orangeB = bob({ frame, amplitude: 8, period: 45, phase: Math.PI });
  const twinkle = 0.35 + 0.65 * Math.abs(Math.sin((Math.PI * frame) / 45));

  const outer = roundedRectPath({ x: 28, y: 28, width: 456, height: 456, radius: 122 });
  const inner = roundedRectPath({ x: 104, y: 104, width: 304, height: 304, radius: 64 });
  const ring = `${outer} ${inner}`;

  return (
    <AbsoluteFill>
      <svg viewBox="0 0 512 512" width="100%" height="100%">
        <defs>
          <linearGradient id="pool-water" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={palette.waterLight} />
            <stop offset="0.45" stopColor={palette.water} />
            <stop offset="1" stopColor={palette.waterDeep} />
          </linearGradient>
          <mask id="pool-ring-mask">
            <rect width={512} height={512} fill="#000" />
            <path d={ring} fillRule="evenodd" fill="#FFF" />
          </mask>
        </defs>

        <g mask="url(#pool-ring-mask)">
          <rect width={512} height={512} fill="url(#pool-water)" />
          <WaveLines y={72} width={512} color={palette.cream} opacity={0.45} speed={2} />
          <WaveLines y={130} width={512} color={palette.waterLight} opacity={0.7} speed={1.5} wavelength={80} />
          <WaveLines y={378} width={512} color={palette.waterLight} opacity={0.55} speed={1.8} wavelength={70} />
          <WaveLines y={438} width={512} color={palette.cream} opacity={0.4} speed={2.2} />
        </g>

        <path d={ring} fillRule="evenodd" fill="none" stroke={palette.cream} strokeWidth={5} opacity={0.55} />

        <g transform={`translate(64 250) translate(0 ${orangeA})`}>
          <OrangeSlice radius={24} rotation={orangeA} />
        </g>
        <g transform={`translate(448 320) translate(0 ${orangeB})`}>
          <OrangeSlice radius={22} rotation={-orangeB} />
        </g>

        <Sparkle x={120} y={446} size={10} opacity={twinkle} />
        <Sparkle x={420} y={150} size={8} opacity={1 - twinkle * 0.6} rotation={20} />

        <Ripples x={256} y={452} baseRadius={16} spread={44} squash={0.35} count={3} strokeWidth={3} />

        <g transform={`translate(256 82) translate(0 ${headFloat})`}>
          <CapybaraFace scale={0.42} blink={blink} />
        </g>
        <ellipse cx={256} cy={128} rx={46} ry={9} stroke={palette.cream} strokeWidth={3} fill="none" opacity={0.5 + 0.3 * Math.sin((Math.PI * frame) / 45)} />
      </svg>
    </AbsoluteFill>
  );
}
