import React, { useEffect, useMemo, useState } from 'react';
import { Settings2, Cpu } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useTranslation } from '@/core/i18n';
import { hasProAiModelAccess, isProAiModelId } from '@/features/billing/lib/plan-entitlements';
import type { AiEngineConfig, AiProviderId } from '../types';
import {
  AI_PROVIDERS,
  DEFAULT_AI_MODEL,
  DEFAULT_STANDARD_AI_MODEL,
  getProviderMeta,
  getStoredAiConfig,
  getStoredProviderKey,
  getVerifiedModelsForProvider,
  saveStoredAiConfig,
} from '../services/ai-storage';
import { AiSettingsDialog } from './ai-settings-dialog';

export type AtlasModelCapability = 'reasoning' | 'fast' | 'all';

const FAST_MODEL_PATTERN = /(mini|flash|haiku|instant|8b|nano|lite|small|fast|turbo|3b|7b|9b)/i;
const REASONING_MODEL_PATTERN = /(pro|sonnet|opus|70b|120b|405b|4o|r1|reasoning|o1|o3|o4|large|2\.5|3\.5|3\.7)/i;

export interface AtlasModelSelectorProps {
  config: AiEngineConfig;
  onConfigChange: (next: AiEngineConfig) => void;
  capability?: AtlasModelCapability;
}

export function AtlasModelSelector({
  config,
  onConfigChange,
  capability = 'all',
}: AtlasModelSelectorProps) {
  const { t } = useTranslation();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [hasProAccess, setHasProAccess] = useState(() => hasProAiModelAccess());

  useEffect(() => {
    const sync = () => setHasProAccess(hasProAiModelAccess());
    window.addEventListener('anticeil_subscription_changed', sync);
    return () => window.removeEventListener('anticeil_subscription_changed', sync);
  }, []);

  const hasCustomApiKey = Boolean(config.apiKey && config.apiKey.trim().length > 0 && config.provider !== 'groq');
  const canUseProModels = hasProAccess || hasCustomApiKey;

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
      list.push({ id: canUseProModels ? DEFAULT_AI_MODEL : DEFAULT_STANDARD_AI_MODEL, name: canUseProModels ? DEFAULT_AI_MODEL : DEFAULT_STANDARD_AI_MODEL, desc: '' });
    }
    if (capability === 'all') return list;

    const pattern = capability === 'fast' ? FAST_MODEL_PATTERN : REASONING_MODEL_PATTERN;
    return [...list].sort((a, b) => {
      const aMatch = pattern.test(a.id) || pattern.test(a.name) ? 1 : 0;
      const bMatch = pattern.test(b.id) || pattern.test(b.name) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [verifiedModels, config.model, config.provider, capability, canUseProModels]);

  const handleProviderChange = (nextProvider: AiProviderId) => {
    const meta = getProviderMeta(nextProvider);
    const savedKey = getStoredProviderKey(nextProvider);
    const models = getVerifiedModelsForProvider(nextProvider);
    const preferredFallback = nextProvider === 'groq' ? (hasProAccess ? DEFAULT_AI_MODEL : DEFAULT_STANDARD_AI_MODEL) : '';
    const firstNonPro = models.find((m) => !isProAiModelId(m.id));
    const nextModel = (hasProAccess || savedKey.trim()) ? (models[0]?.id || preferredFallback) : (firstNonPro?.id || preferredFallback);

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
    if (isProAiModelId(nextModel) && !canUseProModels) {
      toast.info(t('Model AI Pro (120B / Reasoning / Pro) tersedia untuk pelanggan Nectar VIP dan Royal Enterprise.'));
      window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
      return;
    }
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
              {modelOptions.map((m) => {
                const isFast = FAST_MODEL_PATTERN.test(m.id) || FAST_MODEL_PATTERN.test(m.name);
                const isReasoning = REASONING_MODEL_PATTERN.test(m.id) || REASONING_MODEL_PATTERN.test(m.name);
                const isPro = isProAiModelId(m.id);
                const isLocked = isPro && !canUseProModels;
                const tag = isLocked
                  ? ' · 🔒 Pro (Nectar+)'
                  : isPro
                    ? ' · Pro'
                    : capability === 'fast' && isFast
                      ? ' · Fast'
                      : capability === 'reasoning' && isReasoning
                        ? ' · Reasoning'
                        : '';
                return (
                  <SelectItem key={m.id} value={m.id} className="text-xs">
                    {m.name}
                    {tag}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        ) : (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setIsSettingsOpen(true)}
            className="h-7 px-2.5 text-[11px] text-warning-text border-warning/40 bg-warning/10 hover:bg-warning/20 cursor-pointer"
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
