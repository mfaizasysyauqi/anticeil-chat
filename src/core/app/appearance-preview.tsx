import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/core/i18n';
import {
  DiscordPreviewPanel,
  type PreviewPanelMode,
} from '@/features/user-settings/presentation/components/appearance/discord-preview-panel';
import {
  COLOR_THEME_LIST,
  CUSTOM_THEME_ID,
  DEFAULT_CUSTOM_THEME_CONFIG,
  applyColorTheme,
  applyCustomColorTheme,
  generateRandomCustomTheme,
  getColorThemeConfig,
  getSavedCustomColorTheme,
  revertColorTheme,
  type CustomColorThemeConfig,
} from '@/features/user-settings/utils/color-theme-definitions';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';
import { toast } from 'sonner';

interface AppearancePreviewState {
  mode: PreviewPanelMode;
  itemId: string;
  savedAppIcon: string;
}

/**
 * Panel pratinjau appearance (tema, tema kustom, ikon aplikasi) beserta seluruh
 * state dan listener window-nya. Mandiri agar App tetap berupa shell tipis.
 */
export function AppearancePreviewPanel() {
  const { t } = useTranslation();
  const [previewState, setPreviewState] = useState<AppearancePreviewState | null>(null);
  const [customThemeConfig, setCustomThemeConfig] = useState<CustomColorThemeConfig>(() =>
    getSavedCustomColorTheme(),
  );
  const previewStateRef = useRef<AppearancePreviewState | null>(null);

  useEffect(() => {
    previewStateRef.current = previewState;
  }, [previewState]);

  const revertActivePreview = useCallback((state: AppearancePreviewState | null) => {
    if (!state) return;
    if (state.mode === 'theme' || state.mode === 'custom_theme') {
      revertColorTheme();
    } else {
      window.dispatchEvent(
        new CustomEvent('anticeil_app_icon_changed', {
          detail: { icon: state.savedAppIcon || 'default' },
        }),
      );
    }
  }, []);

  useEffect(() => {
    const handleEnterPreview = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const mode: PreviewPanelMode =
        detail.mode === 'icon'
          ? 'icon'
          : detail.mode === 'custom_theme'
          ? 'custom_theme'
          : 'theme';
      if (mode === 'custom_theme') {
        const savedCustom = getSavedCustomColorTheme();
        setCustomThemeConfig(savedCustom);
        applyCustomColorTheme(savedCustom, true);
      }
      setPreviewState({
        mode,
        itemId: String(
          detail.itemId ||
            (mode === 'custom_theme'
              ? CUSTOM_THEME_ID
              : mode === 'theme'
              ? (COLOR_THEME_LIST[0]?.id || 'mint_breeze')
              : 'default'),
        ),
        savedAppIcon: String(detail.savedAppIcon || 'default'),
      });
    };

    const handleOpenSettings = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (!detail.fromPreview && previewStateRef.current) {
        revertActivePreview(previewStateRef.current);
        setPreviewState(null);
      }
    };

    window.addEventListener('anticeil_enter_appearance_preview', handleEnterPreview);
    window.addEventListener('anticeil_open_user_settings', handleOpenSettings);
    return () => {
      window.removeEventListener('anticeil_enter_appearance_preview', handleEnterPreview);
      window.removeEventListener('anticeil_open_user_settings', handleOpenSettings);
    };
  }, [revertActivePreview]);

  const closePreviewAndOpenSettings = (
    targetSection: 'appearance' | 'appearance-app-icon' | 'nitro',
  ) => {
    revertActivePreview(previewState);
    setPreviewState(null);
    window.dispatchEvent(
      new CustomEvent('anticeil_open_user_settings', {
        detail: { section: targetSection, fromPreview: true },
      }),
    );
  };

  if (!previewState) return null;

  return (
    <DiscordPreviewPanel
      mode={previewState.mode}
      currentPreviewId={previewState.itemId}
      customThemeConfig={customThemeConfig}
      onCustomThemeChange={(next) => {
        setCustomThemeConfig(next);
        applyCustomColorTheme(next, true);
      }}
      onSurpriseCustomTheme={() => {
        const next = generateRandomCustomTheme();
        setCustomThemeConfig(next);
        applyCustomColorTheme(next, true);
      }}
      onResetCustomTheme={() => {
        const next = { ...DEFAULT_CUSTOM_THEME_CONFIG, colors: [...DEFAULT_CUSTOM_THEME_CONFIG.colors] };
        setCustomThemeConfig(next);
        applyCustomColorTheme(next, true);
      }}
      onApplyTheme={() => {
        if (previewState.mode === 'custom_theme') {
          const saved = applyCustomColorTheme(customThemeConfig, false);
          void userSettingsApi.updateSettings({
            appearance: { selectedColorTheme: CUSTOM_THEME_ID, customTheme: saved } as any,
          });
          toast.success(t('Tema kustom diterapkan!'));
          setPreviewState(null);
        } else if (previewState.mode === 'theme') {
          const id = previewState.itemId;
          applyColorTheme(id, false);
          void userSettingsApi.updateSettings({
            appearance: { selectedColorTheme: id } as any,
          });
          toast.success(t('Tema warna diubah ke {{theme}}', { theme: getColorThemeConfig(id).name }));
          setPreviewState(null);
        } else {
          const iconId = previewState.itemId;
          try {
            localStorage.setItem('anticeil_app_icon', iconId);
          } catch {}
          void userSettingsApi.updateSettings({
            appearance: { selectedAppIcon: iconId } as any,
          });
          window.dispatchEvent(
            new CustomEvent('anticeil_app_icon_changed', { detail: { icon: iconId } }),
          );
          toast.success(t('Ikon aplikasi diterapkan!'));
          setPreviewState(null);
        }
      }}
      onSwitchMode={(nextMode) => {
        if (nextMode === 'custom_theme') {
          const savedCustom = getSavedCustomColorTheme();
          setCustomThemeConfig(savedCustom);
          applyCustomColorTheme(savedCustom, true);
          setPreviewState((prev) =>
            prev ? { ...prev, mode: 'custom_theme', itemId: CUSTOM_THEME_ID } : prev,
          );
        } else {
          setPreviewState((prev) => (prev ? { ...prev, mode: nextMode } : prev));
        }
      }}
      onSelectPreview={(id) => {
        setPreviewState((prev) => (prev ? { ...prev, itemId: id } : prev));
        if (previewState.mode === 'theme') {
          applyColorTheme(id, true);
        } else {
          window.dispatchEvent(
            new CustomEvent('anticeil_app_icon_preview', {
              detail: { icon: id },
            }),
          );
        }
      }}
      onExitPreview={() =>
        closePreviewAndOpenSettings(
          previewState.mode === 'icon' ? 'appearance-app-icon' : 'appearance',
        )
      }
      onUnlockNectar={() => closePreviewAndOpenSettings('nitro')}
    />
  );
}
