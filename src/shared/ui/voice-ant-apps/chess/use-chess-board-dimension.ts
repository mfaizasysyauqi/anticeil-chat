import { useEffect, useRef, useState } from 'react';

export function useChessBoardDimension() {
  const boardWrapperRef = useRef<HTMLDivElement>(null);
  const [boardDimension, setBoardDimension] = useState<number>(400);

  useEffect(() => {
    const el = boardWrapperRef.current;
    if (!el) return;

    const updateDimension = () => {
      const rect = el.getBoundingClientRect();
      const availableSize = Math.floor(Math.min(rect.width, rect.height) - 4);
      if (availableSize > 100) {
        setBoardDimension(availableSize);
      }
    };

    updateDimension();
    const ro = new ResizeObserver(updateDimension);
    ro.observe(el);
    window.addEventListener('resize', updateDimension);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateDimension);
    };
  }, []);

  return { boardWrapperRef, boardDimension };
}
