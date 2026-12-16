import { useEffect, useState } from 'react';
import { isTauriRuntime } from '@/shared/api/voice/speech-adapter-utils';

export function useWindowControls() {
  const [showReactControls, setShowReactControls] = useState(false);
  const [isDesktopTauri, setIsDesktopTauri] = useState(false);

  const handleWinAction = async (action: 'minimize' | 'toggle_maximize' | 'close') => {
    if (!isTauriRuntime()) return;
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window');
      const win = getCurrentWindow();
      if (action === 'minimize') return await win.minimize();
      if (action === 'toggle_maximize') {
        try {
          return await win.toggleMaximize();
        } catch {
          const isMax = await win.isMaximized();
          return isMax ? await win.unmaximize() : await win.maximize();
        }
      }
      if (action === 'close') return await win.close();
    } catch (err) {
      console.warn(`[Desktop] @tauri-apps/api/window ${action} error:`, err);
    }

    try {
      const invoke =
        (window as any).__TAURI_INTERNALS__?.invoke ||
        (window as any).__TAURI__?.core?.invoke;
      if (invoke) {
        if (action === 'minimize') return await invoke('plugin:window|minimize', { label: 'main' });
        if (action === 'toggle_maximize') return await invoke('plugin:window|toggle_maximize', { label: 'main' });
        if (action === 'close') return await invoke('plugin:window|close', { label: 'main' });
      }
    } catch (_) {}

    try {
      const invoke =
        (window as any).__TAURI_INTERNALS__?.invoke ||
        (window as any).__TAURI__?.core?.invoke;
      if (invoke) {
        if (action === 'minimize') return await invoke('minimize_window');
        if (action === 'toggle_maximize') return await invoke('toggle_maximize_window');
        if (action === 'close') return await invoke('close_window');
      }
    } catch (_) {}

    if (typeof (window as any).__anticeil_window_action === 'function') {
      try {
        await (window as any).__anticeil_window_action(action);
      } catch (_) {}
    }
  };

  useEffect(() => {
    const bindInjectedControls = () => {
      const container = document.getElementById('anticeil-titlebar-controls');
      if (container) {
        // Native controls injected at right edge: suppress React duplicate
        setShowReactControls(false);

        const bindBtn = (
          btn: Element | null,
          action: 'minimize' | 'toggle_maximize' | 'close'
        ) => {
          if (!btn || (btn as HTMLElement).dataset.anticeilBound === 'true') return;
          (btn as HTMLElement).dataset.anticeilBound = 'true';

          btn.addEventListener(
            'click',
            async (e) => {
              e.preventDefault();
              e.stopPropagation();
              e.stopImmediatePropagation();
              await handleWinAction(action);
            },
            { capture: true }
          );
        };

        const buttons = Array.from(container.querySelectorAll('button'));
        if (buttons.length >= 3) {
          bindBtn(buttons[0], 'minimize');
          bindBtn(buttons[1], 'toggle_maximize');
          bindBtn(buttons[2], 'close');
        } else {
          bindBtn(
            container.querySelector('button[title*="Min" i], button[aria-label*="Min" i], .anticeil-win-min'),
            'minimize'
          );
          bindBtn(
            container.querySelector('button[title*="Max" i], button[aria-label*="Max" i], .anticeil-win-max'),
            'toggle_maximize'
          );
          bindBtn(
            container.querySelector('button[title*="Close" i], button[aria-label*="Close" i], .anticeil-win-close'),
            'close'
          );
        }
        return true;
      }
      return false;
    };

    const hasTauri = Boolean(
      (window as any).__TAURI_INTERNALS__ ||
      (window as any).__TAURI__ ||
      (window as any).__anticeil_window_action ||
      navigator.userAgent.includes('Tauri')
    );

    if (hasTauri) {
      setIsDesktopTauri(true);
      const found = bindInjectedControls();
      if (!found) {
        const timer = setTimeout(() => {
          if (!document.getElementById('anticeil-titlebar-controls')) {
            setShowReactControls(true);
          }
        }, 400);
        const interval = setInterval(bindInjectedControls, 500);
        return () => {
          clearTimeout(timer);
          clearInterval(interval);
        };
      }
      const interval = setInterval(bindInjectedControls, 500);
      return () => clearInterval(interval);
    }
  }, []);

  return { showReactControls, isDesktopTauri, handleWinAction };
}
