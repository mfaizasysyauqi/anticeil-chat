import { useEffect } from 'react';
import { overlayRepository } from '@/features/overlay/data/repositories/overlay-repository';

interface UseOverlayInteractiveRegionsParams {
  isDesktop: boolean;
  isOverlayWindow: boolean;
  isUnlocked: boolean;
}

export function useOverlayInteractiveRegions({
  isDesktop,
  isOverlayWindow,
  isUnlocked,
}: UseOverlayInteractiveRegionsParams) {
  const supportsRegionClickThrough =
    isDesktop &&
    isOverlayWindow &&
    typeof navigator !== 'undefined' &&
    /windows/i.test(navigator.userAgent);

  useEffect(() => {
    if (!isDesktop || !isOverlayWindow) return;
    overlayRepository.setOverlayAlwaysOnTop(true).catch(() => {});
    if (supportsRegionClickThrough) return;
    overlayRepository.setClickThrough(!isUnlocked).catch(() => {});
  }, [isDesktop, isOverlayWindow, isUnlocked, supportsRegionClickThrough]);

  useEffect(() => {
    if (!supportsRegionClickThrough) return;
    let interactionActive = false;
    const updateRegions = () => {
      if (interactionActive) {
        overlayRepository
          .setOverlayRegions([[0, 0, window.innerWidth, window.innerHeight]], true)
          .catch(() => {});
        return;
      }
      const regions = Array.from(
        document.querySelectorAll<HTMLElement>('[data-overlay-region]'),
      )
        .filter((node) => {
          const style = window.getComputedStyle(node);
          if (
            style.pointerEvents === 'none' ||
            style.visibility === 'hidden' ||
            style.display === 'none'
          ) {
            return false;
          }
          const rect = node.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0;
        })
        .map((node) => {
          const rect = node.getBoundingClientRect();
          return [rect.left, rect.top, rect.width, rect.height];
        });
      overlayRepository.setOverlayRegions(regions, true).catch(() => {});
    };
    const handlePointerDown = (event: PointerEvent) => {
      const target =
        event.target instanceof Element
          ? event.target.closest('[data-overlay-region]')
          : null;
      if (!target) return;
      interactionActive = true;
      updateRegions();
    };
    const handlePointerUp = () => {
      if (!interactionActive) return;
      interactionActive = false;
      updateRegions();
    };
    updateRegions();
    const interval = window.setInterval(updateRegions, 350);
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('pointerup', handlePointerUp, true);
    window.addEventListener('pointercancel', handlePointerUp, true);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('pointerup', handlePointerUp, true);
      window.removeEventListener('pointercancel', handlePointerUp, true);
      overlayRepository.setOverlayRegions([], false).catch(() => {});
    };
  }, [supportsRegionClickThrough]);
}
