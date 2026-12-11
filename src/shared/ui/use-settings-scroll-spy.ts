import React, { useEffect } from 'react';
import type { SettingsNavItem } from './two-pane-settings-dialog';

export interface UseSettingsScrollSpyParams {
  activeItem: SettingsNavItem | null;
  activeSection: string;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  setActiveSubIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export function useSettingsScrollSpy({
  activeItem,
  activeSection,
  scrollRef,
  setActiveSubIds,
}: UseSettingsScrollSpyParams) {
  useEffect(() => {
    const subItems = activeItem?.subItems;
    if (!subItems || subItems.length === 0) {
      setActiveSubIds([]);
      return;
    }

    const container = scrollRef.current;
    if (!container) return;

    let ticking = false;

    const updateSpy = () => {
      const containerRect = container.getBoundingClientRect();
      const containerTop = containerRect.top;
      const containerBottom = containerRect.bottom;

      // 1. Find all subItem sections physically visible in the content viewport
      const visibleIds: string[] = [];
      for (const sub of subItems) {
        const el = container.querySelector(`#${CSS.escape(sub.id)}`);
        if (el) {
          const rect = el.getBoundingClientRect();
          // Element is visible if its top is above bottom threshold and bottom is below top threshold
          const isVisible = rect.top < containerBottom - 40 && rect.bottom > containerTop + 30;
          if (isVisible) {
            visibleIds.push(sub.id);
          }
        }
      }

      // 2. If nothing is in view (e.g. scrolled between or above), fallback to current top section
      if (visibleIds.length === 0) {
        let currentTop = subItems[0].id;
        for (const sub of subItems) {
          const el = container.querySelector(`#${CSS.escape(sub.id)}`);
          if (el) {
            const rect = el.getBoundingClientRect();
            if (rect.top <= containerTop + 100) {
              currentTop = sub.id;
            }
          }
        }
        visibleIds.push(currentTop);
      }

      setActiveSubIds(visibleIds);
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        requestAnimationFrame(updateSpy);
        ticking = true;
      }
    };

    // Run once on mount / section switch
    updateSpy();

    container.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      container.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [activeSection, activeItem?.subItems, scrollRef, setActiveSubIds]);
}
