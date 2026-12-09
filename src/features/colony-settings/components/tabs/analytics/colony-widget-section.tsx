import React, { useState, useEffect } from 'react';
import { Copy, Check, RefreshCw, ExternalLink } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import {
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsTextarea,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { api } from '@/lib/api';

interface ColonyWidgetSectionProps {
  widgetEnabled: boolean;
  setWidgetEnabled: (enabled: boolean) => void;
  activeColonyId: string;
  widgetApiUrl: string;
  widgetIframeSnippet: string;
  t: (key: string, params?: Record<string, any>) => string;
}

export type ServerWidgetSectionProps = ColonyWidgetSectionProps;

export function ColonyWidgetSection({
  widgetEnabled,
  setWidgetEnabled,
  activeColonyId,
  widgetApiUrl,
  widgetIframeSnippet,
  t,
}: ColonyWidgetSectionProps) {
  const [hasCopiedId, setHasCopiedId] = useState(false);
  const [hasCopiedApi, setHasCopiedApi] = useState(false);
  const [hasCopiedWidget, setHasCopiedWidget] = useState(false);
  const [widgetPreview, setWidgetPreview] = useState<any | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);

  const loadWidgetPreview = async () => {
    if (!activeColonyId) return;
    setIsLoadingPreview(true);
    setPreviewError(null);
    try {
      const data = await api.get<any>(`/v1/colonies/${encodeURIComponent(activeColonyId)}/widget.json`);
      setWidgetPreview(data);
    } catch (err: any) {
      setWidgetPreview(null);
      setPreviewError(
        err?.message ||
          t('Simpan perubahan terlebih dahulu agar endpoint publik Widget dapat diakses.'),
      );
    } finally {
      setIsLoadingPreview(false);
    }
  };

  useEffect(() => {
    setWidgetPreview(null);
    setPreviewError(null);
    if (widgetEnabled) {
      void loadWidgetPreview();
    }
  }, [activeColonyId, widgetEnabled]);

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-sm font-bold text-foreground">
          {t('Colony Widget')}
        </h3>
        <p className="text-xs text-muted-foreground mt-0.5">
          {t(
            'Embed an HTML widget on your website to display your online members, voice channels, and invite link.',
          )}
        </p>
      </div>

      <div className="flex items-center justify-between gap-4">
        <span className="text-xs text-foreground font-medium">
          {t('Enable Colony Widget')}
        </span>
        <Switch
          checked={widgetEnabled}
          onCheckedChange={setWidgetEnabled}
        />
      </div>

      <p className="text-xs text-muted-foreground leading-relaxed">
        {t(
          'By enabling the widget, your colony profile will be visible to others outside of your colony members. You can control Profile privacy in Colony Settings > Profile.',
        )}
      </p>

      {/* Expanded Widget Details when Enabled */}
      {widgetEnabled && (
        <SettingsCard padding="md" className="mt-4 space-y-4">
          {/* Server ID */}
          <SettingsField label={t('Colony ID')}>
            <div className="flex items-center gap-2">
              <SettingsInput
                type="text"
                readOnly
                value={activeColonyId}
                className="font-mono"
              />
              <SettingsButton
                size="sm"
                variant={hasCopiedId ? 'success' : 'outline'}
                onClick={() => {
                  navigator.clipboard.writeText(activeColonyId);
                  setHasCopiedId(true);
                  toast.success(t('Colony ID disalin ke clipboard!'));
                  setTimeout(() => setHasCopiedId(false), 2000);
                }}
                className="h-9 px-3 shrink-0"
              >
                {hasCopiedId ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {hasCopiedId ? t('Disalin') : t('Salin')}
              </SettingsButton>
            </div>
          </SettingsField>

          {/* JSON API */}
          <SettingsField label={t('JSON API')}>
            <div className="flex items-center gap-2">
              <SettingsInput
                type="text"
                readOnly
                value={widgetApiUrl}
                className="font-mono truncate"
              />
              <SettingsButton
                size="sm"
                variant={hasCopiedApi ? 'success' : 'outline'}
                onClick={() => {
                  navigator.clipboard.writeText(widgetApiUrl);
                  setHasCopiedApi(true);
                  toast.success(t('Widget API URL disalin!'));
                  setTimeout(() => setHasCopiedApi(false), 2000);
                }}
                className="h-9 px-3 shrink-0"
              >
                {hasCopiedApi ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {hasCopiedApi ? t('Disalin') : t('Salin')}
              </SettingsButton>
            </div>
          </SettingsField>

          {/* Premade HTML Snippet */}
          <SettingsField label={t('Premade Widget Code')}>
            <div className="relative">
              <SettingsTextarea
                readOnly
                value={widgetIframeSnippet}
                rows={3}
                className="text-muted-foreground font-mono pb-10"
              />
              <SettingsButton
                size="xs"
                variant={hasCopiedWidget ? 'success' : 'outline'}
                onClick={() => {
                  navigator.clipboard.writeText(widgetIframeSnippet);
                  setHasCopiedWidget(true);
                  toast.success(t('Kode embed widget berhasil disalin!'));
                  setTimeout(() => setHasCopiedWidget(false), 2000);
                }}
                className="absolute right-2.5 bottom-2.5 bg-background"
              >
                {hasCopiedWidget ? (
                  <Check className="w-3 h-3" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                {hasCopiedWidget ? t('Disalin') : t('Salin Iframe')}
              </SettingsButton>
            </div>
          </SettingsField>

          {/* Live Widget Endpoint Verification & Preview */}
          <div className="pt-2 border-t border-border/50 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-foreground">
                {t('Pratinjau Langsung Widget Publik')}
              </span>
              <div className="flex items-center gap-2">
                <SettingsButton
                  size="xs"
                  variant="outline"
                  onClick={loadWidgetPreview}
                  disabled={isLoadingPreview}
                >
                  <RefreshCw className={isLoadingPreview ? 'w-3 h-3 animate-spin' : 'w-3 h-3'} />
                  {t('Uji Endpoint Widget')}
                </SettingsButton>
                <a
                  href={`/widget?id=${encodeURIComponent(activeColonyId)}&theme=dark`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                >
                  <span>{t('Buka Embed')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {widgetPreview ? (
              <div className="p-3 rounded-lg border border-border/70 bg-muted/30 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-foreground">{widgetPreview.name}</span>
                  <span className="text-[11px] text-success-text font-medium">
                    ● {widgetPreview.presence_count ?? 0} {t('anggota online')}
                  </span>
                </div>
                {Array.isArray(widgetPreview.channels) && widgetPreview.channels.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {widgetPreview.channels.slice(0, 6).map((ch: any) => (
                      <span
                        key={ch.id}
                        className="px-2 py-0.5 rounded bg-background/80 border border-border/60 text-[10px] text-muted-foreground"
                      >
                        {ch.type === 'voice' ? '🔊' : '#'} {ch.name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ) : previewError ? (
              <p className="text-[11px] text-muted-foreground italic">{previewError}</p>
            ) : null}
          </div>
        </SettingsCard>
      )}
    </div>
  );
}

export const ServerWidgetSection = ColonyWidgetSection;
