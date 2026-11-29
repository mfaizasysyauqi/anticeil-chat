import React, { useMemo, useState } from 'react';
import { Settings2, Cpu } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/core/i18n';
import type { AiEngineConfig, AiProviderId } from '../types';
import {
  AI_PROVIDERS,
  DEFAULT_AI_MODEL,
  getProviderMeta,
  getStoredAiConfig,
  getStoredProviderKey,
  getVerifiedModelsForProvider,
  saveStoredAiConfig,
} from '../services/ai-storage';
import { AiSettingsDialog } from './ai-settings-dialog';

export interface AtlasModelSelectorProps {
  config: AiEngineConfig;
  onConfigChange: (next: AiEngineConfig) => void;
}

export function AtlasModelSelector({ config, onConfigChange }: AtlasModelSelectorProps) {
  const { t } = useTranslation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const verifiedModels = useMemo(
    () => getVerifiedModelsForProvider(config.provider),
    [config.provider, isSettingsOpen],
  );

  const modelOptions = useMemo(() => {
    const list = [...verifiedModels];
    if (config.model && !list.some((m) => m.id === config.model)) {
      list.unshift({ id: config.model, name: config.model, desc: '' });
    }
    if (list.length === 0 && config.provider === 'groq') {
      list.push({ id: DEFAULT_AI_MODEL, name: DEFAULT_AI_MODEL, desc: '' });
    }
    return list;
  }, [verifiedModels, config.model, config.provider]);

  const handleProviderChange = (nextProvider: AiProviderId) => {
    const meta = getProviderMeta(nextProvider);
    const savedKey = getStoredProviderKey(nextProvider);
    const models = getVerifiedModelsForProvider(nextProvider);
    const nextModel = models[0]?.id || (nextProvider === 'groq' ? DEFAULT_AI_MODEL : '');

    saveStoredAiConfig(savedKey, nextModel, nextProvider, meta.defaultBaseUrl);
    onConfigChange(getStoredAiConfig());

    // Prompt settings dialog if the selected provider has no verified models or missing key
    if (
      (nextProvider !== 'groq' && nextProvider !== 'openai_compatible' && !savedKey.trim()) ||
      models.length === 0
    ) {
      setIsSettingsOpen(true);
    }
  };

  const handleModelChange = (nextModel: string) => {
    saveStoredAiConfig(config.apiKey, nextModel, config.provider, config.baseUrl);
    onConfigChange(getStoredAiConfig());
  };

  return (
    <>
      <div className="flex items-center gap-1.5 flex-wrap">
        <Select value={config.provider} onValueChange={(v) => handleProviderChange(v as AiProviderId)}>
          <SelectTrigger className="h-7 w-[125px] text-[11px] bg-background border-border">
            <SelectValue placeholder={t('Provider')} />
          </SelectTrigger>
          <SelectContent className="max-h-64">
            {AI_PROVIDERS.map((p) => (
              <SelectItem key={p.id} value={p.id} className="text-xs">
                {p.shortName}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {modelOptions.length > 0 ? (
          <Select value={config.model} onValueChange={handleModelChange}>
            <SelectTrigger className="h-7 w-[155px] text-[11px] bg-background border-border">
              <Cpu className="w-3 h-3 mr-1 text-primary shrink-0" />
              <SelectValue placeholder={t('Pilih Model')} />
            </SelectTrigger>
            <SelectContent className="max-h-64">
              {modelOptions.map((m) => (
                <SelectItem key={m.id} value={m.id} className="text-xs">
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsSettingsOpen(true)}
            className="h-7 px-2.5 text-[11px] text-amber-500 border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 cursor-pointer"
          >
            {t('Atur Model & Key')}
          </Button>
        )}

        <Button
          type="button"
          size="icon"
          variant="outline"
          onClick={() => setIsSettingsOpen(true)}
          className="h-7 w-7 cursor-pointer shrink-0"
          title={t('Pengaturan API Key & Verifikasi Model Atlas')}
        >
          <Settings2 className="w-3.5 h-3.5" />
        </Button>
      </div>

      <AiSettingsDialog
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onConfigSaved={() => onConfigChange(getStoredAiConfig())}
      />
    </>
  );
}
