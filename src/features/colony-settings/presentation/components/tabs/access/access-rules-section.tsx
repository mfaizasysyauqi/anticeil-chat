import { Plus, Trash2 } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsInput,
} from '@/shared/ui/settings-ui';
import { Switch } from '@/shared/ui/switch';

const EXAMPLE_RULES = [
  'Hormati semua anggota tanpa diskriminasi',
  'Dilarang spamming, promosi tak berizin, atau tautan mencurigakan',
  'Jaga diskusi tetap sesuai topik saluran yang ditentukan',
  'Dilarang membagikan konten dewasa atau yang melanggar hukum',
];

interface AccessRulesSectionProps {
  rulesEnabled: boolean;
  onRulesEnabledChange: (enabled: boolean) => void;
  newRuleInput: string;
  onNewRuleInputChange: (value: string) => void;
  onAddRule: (text?: string) => void;
  rules: string[];
  onRemoveRule: (index: number) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AccessRulesSection({
  rulesEnabled,
  onRulesEnabledChange,
  newRuleInput,
  onNewRuleInputChange,
  onAddRule,
  rules,
  onRemoveRule,
  t,
}: AccessRulesSectionProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1 pr-4">
          <h3 className="text-sm font-semibold text-foreground">
            {t('Colony Rules')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Members must agree to rules before they can chat or interact in the colony.')}
          </p>
        </div>
        <Switch
          checked={rulesEnabled}
          onCheckedChange={onRulesEnabledChange}
          className="shrink-0"
        />
      </div>

      {rulesEnabled && (
        <SettingsCard padding="md" className="space-y-4 animate-in fade-in-50">
          <div className="flex items-center gap-2">
            <SettingsInput
              value={newRuleInput}
              onChange={(e) => onNewRuleInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddRule();
                }
              }}
              placeholder={t('Enter a rule...')}
            />
            <SettingsButton
              variant="primary"
              size="default"
              onClick={() => onAddRule()}
              disabled={!newRuleInput.trim()}
              className="shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('Add a rule')}</span>
            </SettingsButton>
          </div>

          <div className="space-y-1.5">
            <span className="text-2xs font-semibold text-muted-foreground">
              {t('Example rules:')}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_RULES.map((example) => (
                <button
                  key={example}
                  type="button"
                  onClick={() => onAddRule(example)}
                  className="text-2xs px-2.5 py-1 rounded-md border border-border bg-transparent hover:border-foreground/45 text-foreground transition-colors cursor-pointer"
                >
                  + {example}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {rules.length === 0 ? (
              <SettingsEmptyState
                className="py-6"
                description={t('Belum ada aturan yang ditambahkan. Tambahkan aturan pertama di atas.')}
              />
            ) : (
              rules.map((rule, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg border border-border bg-transparent hover:border-foreground/45 transition-colors group"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-muted-foreground font-mono mt-0.5 shrink-0">
                      {idx + 1}.
                    </span>
                    <span className="text-xs text-foreground leading-relaxed break-words">
                      {rule}
                    </span>
                  </div>
                  <SettingsButton
                    variant="ghost"
                    size="icon-sm"
                    onClick={() => onRemoveRule(idx)}
                    className="hover:text-destructive hover:border-destructive/40 shrink-0"
                    title={t('Hapus aturan')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </div>
              ))
            )}
          </div>
        </SettingsCard>
      )}
    </div>
  );
}
