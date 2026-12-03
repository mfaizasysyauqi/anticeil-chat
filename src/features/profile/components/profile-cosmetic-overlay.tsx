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
          <span className="absolute top-[12%] left-[16%] size-1.5 rounded-full bg-cyan-300 shadow-[0_0_8px_#22d3ee] animate-pulse" />
          <span className="absolute top-[26%] right-[22%] size-2 rounded-full bg-teal-300 shadow-[0_0_10px_#5eead4] animate-ping" />
          <span className="absolute top-[52%] left-[34%] size-1.5 rounded-full bg-cyan-200 shadow-[0_0_8px_#67e8f9] animate-pulse" />
          <span className="absolute bottom-[24%] left-[18%] size-1.5 rounded-full bg-teal-300 shadow-[0_0_8px_#2dd4bf] animate-pulse" />
          <span className="absolute bottom-[12%] right-[16%] size-2 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee] animate-pulse" />
        </>
      )}
      {!mediaSrc && effectId === 'fireflies' && (
        <>
          <span className="absolute top-[14%] left-[22%] size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#fcd34d] animate-pulse" />
          <span className="absolute top-[28%] right-[18%] size-1.5 rounded-full bg-yellow-300 shadow-[0_0_8px_#fde047] animate-ping" />
          <span className="absolute top-1/2 left-1/2 size-2 rounded-full bg-amber-200 shadow-[0_0_10px_#fbbf24] animate-pulse" />
          <span className="absolute bottom-[22%] left-[20%] size-1.5 rounded-full bg-yellow-400 shadow-[0_0_8px_#facc15] animate-pulse" />
          <span className="absolute bottom-[12%] right-[20%] size-2 rounded-full bg-amber-300 shadow-[0_0_10px_#f59e0b] animate-pulse" />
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
