import React from 'react';
import { cn } from '@/lib/utils';
import { PROFILE_EFFECT_BG_MAP, isCosmeticMediaUrl } from '../data/profile-constants';

export interface ProfileEffectOverlayProps {
  effectId?: string | null;
  imageUrl?: string | null;
  className?: string;
}

export const ProfileEffectOverlay: React.FC<ProfileEffectOverlayProps> = ({
  effectId,
  imageUrl,
  className,
}) => {
  if (!effectId || effectId === 'none') {
    if (!imageUrl) return null;
  }

  const mediaSrc = imageUrl || (isCosmeticMediaUrl(effectId) ? effectId! : null);
  const bgClass = (effectId && PROFILE_EFFECT_BG_MAP[effectId]) || '';

  return (
    <div className={cn('absolute inset-0 pointer-events-none select-none z-20 overflow-hidden', bgClass, className)}>
      {!mediaSrc && effectId === 'teal_sparkles' && (
        <>
          <span className="absolute top-3 left-5 size-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee] animate-pulse" />
          <span className="absolute top-10 right-16 size-2 rounded-full bg-teal-300 shadow-[0_0_10px_#5eead4] animate-ping" />
          <span className="absolute top-1/2 left-1/3 size-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#67e8f9] animate-pulse" />
          <span className="absolute bottom-8 left-10 size-1.5 rounded-full bg-teal-300 shadow-[0_0_8px_#2dd4bf] animate-pulse" />
          <span className="absolute bottom-4 right-8 size-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-pulse" />
        </>
      )}
      {!mediaSrc && effectId === 'fireflies' && (
        <>
          <span className="absolute top-4 left-8 size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d] animate-pulse" />
          <span className="absolute top-12 right-12 size-1.5 rounded-full bg-yellow-300 shadow-[0_0_8px_#fde047] animate-ping" />
          <span className="absolute top-1/2 left-1/2 size-2 rounded-full bg-amber-200 shadow-[0_0_10px_#fbbf24] animate-pulse" />
          <span className="absolute bottom-7 left-12 size-1.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15] animate-pulse" />
          <span className="absolute bottom-3 right-10 size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#f59e0b] animate-pulse" />
        </>
      )}
      {!mediaSrc && effectId === 'aurora_glow' && (
        <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/20 via-purple-500/25 to-fuchsia-500/25 animate-pulse" />
      )}
      {mediaSrc && (
        <img
          src={mediaSrc}
          alt="Profile Effect"
          className="absolute inset-0 size-full object-cover mix-blend-screen drop-shadow-[0_0_16px_rgba(0,0,0,0.8)] animate-in fade-in duration-300"
        />
      )}
    </div>
  );
};
