import React from 'react';

export function useStageChatWidth() {
  const stageContainerRef = React.useRef<HTMLDivElement>(null);
  const [stageChatWidth, setStageChatWidth] = React.useState<number>(() => {
    try {
      const saved = localStorage.getItem('anticeil_stage_chat_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 280 && val <= 800) return val;
      }
    } catch {}
    return 360;
  });
  const [isResizingStageChat, setIsResizingStageChat] = React.useState(false);

  const handleStageChatResizeStart = (e: React.PointerEvent) => {
    e.preventDefault();
    const handleEl = e.currentTarget;
    try {
      handleEl.setPointerCapture(e.pointerId);
    } catch {}
    setIsResizingStageChat(true);

    const onPointerMove = (moveEv: PointerEvent) => {
      if (!stageContainerRef.current) return;
      const rect = stageContainerRef.current.getBoundingClientRect();
      if (rect.width <= 0) return;
      const minWidth = 280;
      const maxWidth = Math.max(minWidth, Math.min(rect.width - 320, 750));
      const newWidth = Math.min(Math.max(rect.right - moveEv.clientX, minWidth), maxWidth);
      setStageChatWidth(Math.round(newWidth));
    };

    const onPointerUp = (upEv: PointerEvent) => {
      try {
        handleEl.releasePointerCapture(upEv.pointerId);
      } catch {}
      setIsResizingStageChat(false);
      setStageChatWidth((current) => {
        try {
          localStorage.setItem('anticeil_stage_chat_width', String(current));
        } catch {}
        return current;
      });
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
  };

  const handleStageChatResizeReset = () => {
    setStageChatWidth(360);
    try {
      localStorage.removeItem('anticeil_stage_chat_width');
    } catch {}
  };

  React.useEffect(() => {
    const handleResize = () => {
      if (!stageContainerRef.current) return;
      const rect = stageContainerRef.current.getBoundingClientRect();
      const maxAllowed = Math.max(rect.width - 320, 280);
      setStageChatWidth((prev) => Math.min(prev, maxAllowed));
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  return {
    stageContainerRef,
    stageChatWidth,
    isResizingStageChat,
    handleStageChatResizeStart,
    handleStageChatResizeReset,
  };
}
