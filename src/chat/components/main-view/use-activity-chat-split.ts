import React from 'react';

export function useActivityChatSplit() {
  const [activitySplitHeight, setActivitySplitHeight] = React.useState(70);
  const splitContainerRef = React.useRef<HTMLDivElement>(null);

  const handleSplitPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const handleEl = e.currentTarget;
    handleEl.setPointerCapture(e.pointerId);

    const onPointerMove = (moveEv: PointerEvent) => {
      if (!splitContainerRef.current) return;
      const rect = splitContainerRef.current.getBoundingClientRect();
      if (rect.height <= 0) return;
      const relativeY = moveEv.clientY - rect.top;
      const pct = (relativeY / rect.height) * 100;
      const clamped = Math.min(70, Math.max(50, Math.round(pct)));
      setActivitySplitHeight(clamped);
    };

    const onPointerUp = (upEv: PointerEvent) => {
      try {
        handleEl.releasePointerCapture(upEv.pointerId);
      } catch {}
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  return {
    activitySplitHeight,
    splitContainerRef,
    handleSplitPointerDown,
  };
}
