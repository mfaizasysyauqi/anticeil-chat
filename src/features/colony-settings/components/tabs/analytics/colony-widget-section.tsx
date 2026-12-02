import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { Switch } from '@/components/ui/switch';
import {
  SettingsButton,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsTextarea,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';

interface ColonyWidgetSectionProps {
  widgetEnabled: boolean;
  setWidgetEnabled: (enabled: boolean) => void;
  activeColonyId: string;
  widgetApiUrl: string;
  widgetIframeSnippet: string;
  t: (key: string) => string;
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
        </SettingsCard>
      )}
    </div>
  );
}

export const ServerWidgetSection = ColonyWidgetSection;
