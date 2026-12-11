import React, { useState } from 'react';
import { toast } from 'sonner';
import type { Colony, ColonyChannel, ColonyOnboarding, ColonyOnboardingQuestion } from '@/features/chat/domain/entities/chat-types';
import { CommunityWelcomeDialog } from '@/features/onboarding/presentation/components/community-welcome-dialog';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { useTranslation } from '@/core/i18n/index';
import { OnboardingHero } from '@/features/colony-settings/presentation/components/tabs/onboarding/onboarding-hero';
import { OnboardingFeatureShowcase } from '@/features/colony-settings/presentation/components/tabs/onboarding/onboarding-feature-showcase';
import { OnboardingBuilderDialog } from '@/features/colony-settings/presentation/components/tabs/onboarding/onboarding-builder-dialog';

interface OnboardingTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function OnboardingTab({
  activeColony,
  channels = [],
  onUpdateColony,
  t,
}: OnboardingTabProps) {
  const { t: tx } = useTranslation();
  const onboarding = activeColony.onboarding || {};
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  // Onboarding state
  const [enabled, setEnabled] = useState(onboarding.enabled ?? false);
  const [welcomeMessage, setWelcomeMessage] = useState(
    onboarding.welcomeMessage ||
      tx(
        'Halo! Selamat datang di {{colony}}. Ruang ini dibuat agar kita bisa berdiskusi dan berkolaborasi bersama.',
        { colony: activeColony.name || t('colony ini') },
      ),
  );

  const [startingChannels, setStartingChannels] = useState<string[]>(
    onboarding.defaultChannelIds || channels.slice(0, 3).map((c) => c.id)
  );

  const [questions, setQuestions] = useState<ColonyOnboardingQuestion[]>(
    onboarding.questions || [
      {
        id: 'q1',
        title: t('Apa yang ingin Anda lakukan di colony ini?'),
        options: [
          { id: 'opt1', label: t('📚 Diskusi dan belajar bersama rekan'), channelId: channels[0]?.id },
          { id: 'opt2', label: t('🎮 Main bareng dan obrolan santai'), channelId: channels[1]?.id },
          { id: 'opt3', label: t('🔔 Mendapatkan pengumuman dan berita terbaru'), channelId: channels[0]?.id },
        ],
      },
    ]
  );

  const [rules, setRules] = useState<string[]>(
    onboarding.rules || [
      t('Bersikap sopan dan saling menghargai sesama anggota.'),
      t('Dilarang melakukan spam, phishing, atau promosi tanpa izin admin.'),
      t('Gunakan saluran teks dan suara sesuai dengan fungsinya.'),
    ]
  );

  const [requireRulesAgreement, setRequireRulesAgreement] = useState(
    onboarding.requireRulesAgreement ?? true
  );

  const [newRuleInput, setNewRuleInput] = useState('');
  const [newQuestionTitle, setNewQuestionTitle] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const toggleStartingChannel = (channelId: string) => {
    setStartingChannels((prev) =>
      prev.includes(channelId)
        ? prev.filter((id) => id !== channelId)
        : [...prev, channelId]
    );
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRuleInput.trim()) return;
    setRules((prev) => [...prev, newRuleInput.trim()]);
    setNewRuleInput('');
  };

  const handleRemoveRule = (index: number) => {
    setRules((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestionTitle.trim()) return;
    const newQ: ColonyOnboardingQuestion = {
      id: `q_${Date.now()}`,
      title: newQuestionTitle.trim(),
      options: [
        { id: `opt_${Date.now()}_1`, label: t('Pilihan Pertama') },
        { id: `opt_${Date.now()}_2`, label: t('Pilihan Kedua') },
      ],
    };
    setQuestions((prev) => [...prev, newQ]);
    setNewQuestionTitle('');
  };

  const handleRemoveQuestion = (qId: string) => {
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const handleSaveOnboarding = async (newEnabledState?: boolean) => {
    setIsSaving(true);
    const targetEnabled = typeof newEnabledState === 'boolean' ? newEnabledState : enabled;
    try {
      const updated: ColonyOnboarding = {
        enabled: targetEnabled,
        welcomeMessage,
        defaultChannelIds: startingChannels,
        questions,
        rules,
        requireRulesAgreement,
      };
      await colonyApi.updateColonyOnboarding(activeColony.id, updated);
      await onUpdateColony(activeColony.id, { onboarding: updated });
      setEnabled(targetEnabled);
      toast.success(
        targetEnabled
          ? t('Alur Onboarding colony berhasil diaktifkan & disimpan! 🎉')
          : t('Onboarding colony dinonaktifkan.')
      );
      setIsBuilderOpen(false);
    } catch {
      toast.error(t('Gagal menyimpan Onboarding'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-12 w-full text-foreground">
      <OnboardingHero
        enabled={enabled}
        onOpenBuilder={() => setIsBuilderOpen(true)}
        onOpenPreview={() => setIsPreviewOpen(true)}
        t={t}
      />

      <OnboardingFeatureShowcase
        colonyName={activeColony.name}
        welcomeMessage={welcomeMessage}
        channels={channels}
        startingChannels={startingChannels}
        toggleStartingChannel={toggleStartingChannel}
        questions={questions}
        t={t}
        tx={tx}
      />

      <OnboardingBuilderDialog
        open={isBuilderOpen}
        onOpenChange={setIsBuilderOpen}
        enabled={enabled}
        setEnabled={setEnabled}
        welcomeMessage={welcomeMessage}
        setWelcomeMessage={setWelcomeMessage}
        channels={channels}
        startingChannels={startingChannels}
        toggleStartingChannel={toggleStartingChannel}
        questions={questions}
        onRemoveQuestion={handleRemoveQuestion}
        newQuestionTitle={newQuestionTitle}
        setNewQuestionTitle={setNewQuestionTitle}
        onAddQuestion={handleAddQuestion}
        rules={rules}
        onRemoveRule={handleRemoveRule}
        requireRulesAgreement={requireRulesAgreement}
        setRequireRulesAgreement={setRequireRulesAgreement}
        newRuleInput={newRuleInput}
        setNewRuleInput={setNewRuleInput}
        onAddRule={handleAddRule}
        isSaving={isSaving}
        onSave={() => handleSaveOnboarding()}
        t={t}
      />

      {/* ── MODAL: Live Preview of Welcome Dialog ── */}
      <CommunityWelcomeDialog
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        activeColony={{
          ...activeColony,
          onboarding: {
            enabled,
            welcomeMessage,
            defaultChannelIds: startingChannels,
            questions,
            rules,
            requireRulesAgreement,
          },
        }}
        channels={channels}
        previewMode={true}
      />
    </div>
  );
}
