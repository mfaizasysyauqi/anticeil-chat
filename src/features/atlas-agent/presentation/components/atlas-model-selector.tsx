import { useEffect, useMemo, useState } from 'react';
import { Cpu } from 'lucide-react';
import { toast } from 'sonner';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { useTranslation } from '@/core/i18n/index';
import { hasProAiModelAccess, isProAiModelId } from '@/shared/contracts/billing/plan-entitlements';
import type { AiEngineConfig } from '@/features/atlas-agent/domain/entities/index';
import { getPlanAiModels, getStoredAiConfig, saveStoredAiModel } from '@/features/atlas-agent/services/ai-storage';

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
  const [hasProAccess, setHasProAccess] = useState(() => hasProAiModelAccess());

  useEffect(() => {
    const sync = () => setHasProAccess(hasProAiModelAccess());
    window.addEventListener('anticeil_subscription_changed', sync);
    return () => window.removeEventListener('anticeil_subscription_changed', sync);
  }, []);

  const modelOptions = useMemo(() => {
    const list = getPlanAiModels();
    if (config.model && !list.some((m) => m.id === config.model)) {
      list.unshift({ id: config.model, name: config.model, desc: '', provider: 'openrouter' });
    }
    if (capability === 'all') return list;

    const pattern = capability === 'fast' ? FAST_MODEL_PATTERN : REASONING_MODEL_PATTERN;
    return [...list].sort((a, b) => {
      const aMatch = pattern.test(a.id) || pattern.test(a.name) ? 1 : 0;
      const bMatch = pattern.test(b.id) || pattern.test(b.name) ? 1 : 0;
      return bMatch - aMatch;
    });
  }, [config.model, capability, hasProAccess]);

  const handleModelChange = (nextModel: string) => {
    if (isProAiModelId(nextModel) && !hasProAccess) {
      toast.info(t('Model AI Pro (120B / Reasoning / Pro) tersedia untuk pelanggan Nectar VIP dan Royal Enterprise.'));
      window.dispatchEvent(new CustomEvent('anticeil_open_user_settings', { detail: { section: 'nitro' } }));
      return;
    }
    saveStoredAiModel(nextModel);
    onConfigChange(getStoredAiConfig());
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <Select value={config.model} onValueChange={handleModelChange}>
        <SelectTrigger className="h-7 w-[180px] text-2xs bg-background border-border">
          <Cpu className="w-3 h-3 mr-1 text-primary shrink-0" />
          <SelectValue placeholder={t('Pilih Model')} />
        </SelectTrigger>
        <SelectContent className="max-h-64">
          {modelOptions.map((m) => {
            const isPro = isProAiModelId(m.id);
            const isLocked = isPro && !hasProAccess;
            const tag = isLocked ? ' · 🔒 Pro (Nectar+)' : isPro ? ' · Pro' : '';
            return (
              <SelectItem key={m.id} value={m.id} className="text-xs">
                {m.name}
                {tag}
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    </div>
  );
}
