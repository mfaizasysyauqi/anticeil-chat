import React from 'react';
import { Sparkles, Plus, Trash2, HelpCircle, ShieldCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsCheckbox,
  SettingsField,
  SettingsInput,
  SettingsListCard,
  SettingsListRow,
  SettingsTextarea,
  SettingsToggleCard,
} from '@/shared/ui/settings-ui';
import type { ColonyChannel, ColonyOnboardingQuestion } from '@/features/chat/domain/entities/chat-types';

interface OnboardingBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  enabled: boolean;
  setEnabled: (value: boolean) => void;
  welcomeMessage: string;
  setWelcomeMessage: (value: string) => void;
  channels: ColonyChannel[];
  startingChannels: string[];
  toggleStartingChannel: (channelId: string) => void;
  questions: ColonyOnboardingQuestion[];
  onRemoveQuestion: (qId: string) => void;
  newQuestionTitle: string;
  setNewQuestionTitle: (value: string) => void;
  onAddQuestion: (e: React.FormEvent) => void;
  rules: string[];
  onRemoveRule: (index: number) => void;
  requireRulesAgreement: boolean;
  setRequireRulesAgreement: (value: boolean) => void;
  newRuleInput: string;
  setNewRuleInput: (value: string) => void;
  onAddRule: (e: React.FormEvent) => void;
  isSaving: boolean;
  onSave: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function OnboardingBuilderDialog({
  open,
  onOpenChange,
  enabled,
  setEnabled,
  welcomeMessage,
  setWelcomeMessage,
  channels,
  startingChannels,
  toggleStartingChannel,
  questions,
  onRemoveQuestion,
  newQuestionTitle,
  setNewQuestionTitle,
  onAddQuestion,
  rules,
  onRemoveRule,
  requireRulesAgreement,
  setRequireRulesAgreement,
  newRuleInput,
  setNewRuleInput,
  onAddRule,
  isSaving,
  onSave,
  t,
}: OnboardingBuilderDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="max-h-[85vh] flex flex-col p-0 overflow-hidden bg-background border-border text-foreground shadow-2xl">
        <DialogHeader className="p-5 border-b border-border shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>{t('Konfigurasi Onboarding Colony')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Atur pesan sambutan, saluran default, pertanyaan preferensi, dan peraturan colony.')}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 custom-scrollbar">
          {/* 1. Enable Toggle */}
          <SettingsToggleCard
            title={t('Aktifkan Onboarding Anggota')}
            description={t('Tampilkan layar sambutan saat anggota baru bergabung.')}
            checked={enabled}
            onCheckedChange={setEnabled}
          />

          {/* 2. Welcome Message */}
          <SettingsField label={t('Pesan Sambutan Admin')}>
            <SettingsTextarea
              value={welcomeMessage}
              onChange={(e) => setWelcomeMessage(e.target.value)}
              rows={3}
              placeholder={t('Tulis sambutan ramah untuk anggota baru...')}
            />
          </SettingsField>

          {/* 3. Starting Channels */}
          <SettingsField label={t('Saluran Pembuka Default (Centang untuk ditampilkan):')}>
            <SettingsListCard className="max-h-36 overflow-y-auto custom-scrollbar">
              {channels.map((c) => {
                const isChecked = startingChannels.includes(c.id);
                return (
                  <SettingsListRow
                    key={c.id}
                    interactive
                    onClick={() => toggleStartingChannel(c.id)}
                    className="p-2.5"
                  >
                    <span className="text-xs text-foreground">#{c.name}</span>
                    <SettingsCheckbox
                      checked={isChecked}
                      onCheckedChange={() => toggleStartingChannel(c.id)}
                    />
                  </SettingsListRow>
                );
              })}
            </SettingsListCard>
          </SettingsField>

          {/* 4. Onboarding Questions */}
          <div className="space-y-2.5 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-primary" />
                <span>{t('Pertanyaan Preferensi Anggota')}</span>
              </label>
              <span className="text-xss text-muted-foreground">
                {questions.length} {t('Pertanyaan')}
              </span>
            </div>

            <div className="space-y-2">
              {questions.map((q) => (
                <SettingsCard key={q.id} padding="sm" className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      {q.title}
                    </span>
                    <SettingsButton
                      size="icon-sm"
                      variant="ghost"
                      onClick={() => onRemoveQuestion(q.id)}
                      className="hover:text-destructive"
                      title={t('Hapus pertanyaan')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => (
                      <SettingsBadge key={opt.id} tone="foreground" className="text-2xs">
                        {opt.label}
                      </SettingsBadge>
                    ))}
                  </div>
                </SettingsCard>
              ))}

              <form onSubmit={onAddQuestion} className="flex items-center gap-2 pt-1">
                <SettingsInput
                  value={newQuestionTitle}
                  onChange={(e) => setNewQuestionTitle(e.target.value)}
                  placeholder={t('Tambah pertanyaan baru (e.g. Minat utama Anda?)...')}
                  className="h-8"
                />
                <SettingsButton
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('Tambah')}
                </SettingsButton>
              </form>
            </div>
          </div>

          {/* 5. Server Rules */}
          <div className="space-y-2.5 pt-2 border-t border-border">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                <span>{t('Peraturan Komunitas Colony')}</span>
              </label>
              <label
                htmlFor="require-rules-checkbox"
                className="flex items-center gap-1.5 cursor-pointer text-2xs text-muted-foreground"
              >
                <SettingsCheckbox
                  id="require-rules-checkbox"
                  checked={requireRulesAgreement}
                  onCheckedChange={setRequireRulesAgreement}
                />
                <span>{t('Wajibkan persetujuan')}</span>
              </label>
            </div>

            <div className="space-y-1.5">
              {rules.map((rule, idx) => (
                <SettingsCard
                  key={idx}
                  padding="none"
                  className="flex items-center justify-between px-3 py-2 text-xs text-foreground"
                >
                  <span className="truncate pr-2">
                    {idx + 1}. {rule}
                  </span>
                  <SettingsButton
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => onRemoveRule(idx)}
                    className="hover:text-destructive"
                    title={t('Hapus aturan')}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </SettingsButton>
                </SettingsCard>
              ))}

              <form onSubmit={onAddRule} className="flex items-center gap-2 pt-1">
                <SettingsInput
                  value={newRuleInput}
                  onChange={(e) => setNewRuleInput(e.target.value)}
                  placeholder={t('Tambah butir peraturan colony baru...')}
                  className="h-8"
                />
                <SettingsButton
                  type="submit"
                  size="sm"
                  variant="primary"
                  className="shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('Tambah')}
                </SettingsButton>
              </form>
            </div>
          </div>
        </div>

        <DialogFooter className="p-4 bg-transparent border-t border-border gap-2">
          <SettingsButton
            variant="ghost"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            {t('Batal')}
          </SettingsButton>
          <SettingsButton
            variant="primary"
            size="sm"
            onClick={onSave}
            disabled={isSaving}
            className="px-4"
          >
            {isSaving ? t('Menyimpan...') : t('Simpan Konfigurasi')}
          </SettingsButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
