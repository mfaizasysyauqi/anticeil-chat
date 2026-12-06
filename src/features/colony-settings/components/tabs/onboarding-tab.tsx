import React, { useState } from 'react';
import {
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Check,
  Hash,
  Volume2,
  Users,
  Settings,
  Plus,
  Trash2,
  Eye,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsCheckbox,
  SettingsChoiceCard,
  SettingsField,
  SettingsInput,
  SettingsListCard,
  SettingsListRow,
  SettingsTextarea,
  SettingsToggleCard,
} from '@/components/ui/settings-ui';
import { CommunityAvatar } from '@/chat/chat-avatar';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { Colony, ColonyChannel, ColonyOnboarding, ColonyOnboardingQuestion } from '@/chat/chat-types';
import { CommunityWelcomeDialog } from '@/features/onboarding/components/community-welcome-dialog';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { useTranslation } from '@/core/i18n';

interface OnboardingTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

const TESTIMONIALS = [
  {
    quote:
      'Onboarding let newbies tailor their own unique experience on the colony based on how they wanted to engage. It strengthened our retention over 10% since enabling!',
    author: 'Howl, Harry Potter admin',
  },
  {
    quote:
      'Our new members felt instantly guided instead of lost among 30 channels. Setup questions helped assign gaming roles automatically!',
    author: 'Valkyrie, Apex Legends Colony mod',
  },
  {
    quote:
      'The step-by-step welcome guide cut repeated questions in our general chat by more than half.',
    author: 'Estefano, Anticeil Dev Lead',
  },
];

export function OnboardingTab({
  activeColony,
  channels = [],
  onUpdateColony,
  t,
}: OnboardingTabProps) {
  const { t: tx } = useTranslation();
  const onboarding = activeColony.onboarding || {};
  const [currentTestimonialIdx, setCurrentTestimonialIdx] = useState(0);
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
      {/* ── Top Hero: Wooden Signpost Illustration in Teal Aesthetics ── */}
      <div className="flex flex-col items-center justify-center text-center space-y-4 pt-4">
        {/* Status Pill */}
        <div className="flex items-center gap-2">
          <SettingsBadge tone={enabled ? 'primary' : 'default'} className="px-3 py-1 text-xs">
            <span
              className={cn(
                'size-2 rounded-full border',
                enabled
                  ? 'border-primary bg-primary animate-pulse'
                  : 'border-muted-foreground/60 bg-transparent'
              )}
            />
            {enabled ? t('Onboarding Aktif') : t('Onboarding Belum Aktif')}
          </SettingsBadge>
        </div>

        {/* Signpost SVG in Anticeil Teal tokens */}
        <div className="relative w-36 h-36 flex items-center justify-center">
          <svg className="w-32 h-32 drop-shadow-xl" viewBox="0 0 140 140" fill="none">
            {/* Wooden post in Teal/Emerald */}
            <path d="M64 40H76V130H64V40Z" fill="hsl(var(--accent-teal))" rx="4" />
            <path d="M67 40H73V130H67V40Z" fill="hsl(var(--success-700))" />

            {/* Top Sign pointing right */}
            <path
              d="M36 28H100L112 40L100 52H36C33.7909 52 32 50.2091 32 48V32C32 29.7909 33.7909 28 36 28Z"
              fill="hsl(var(--success-100))"
            />
            <circle cx="48" cy="40" r="3" fill="hsl(var(--accent-teal))" />
            <text x="90" y="44" fill="hsl(var(--accent-teal))" fontSize="16" fontWeight="bold">
              #
            </text>

            {/* Middle Sign pointing left */}
            <path
              d="M104 58H40L28 70L40 82H104C106.209 82 108 80.2091 108 78V62C108 59.7909 106.209 58 104 58Z"
              fill="hsl(var(--success-200))"
            />
            <circle cx="92" cy="70" r="3" fill="hsl(var(--success-700))" />
            <path
              d="M48 66C48 64.5 50 63 52 63C54 63 56 64.5 56 66C56 68 53 71 52 72C51 71 48 68 48 66Z"
              fill="hsl(var(--accent-teal))"
            />

            {/* Bottom Sign pointing right */}
            <path
              d="M42 88H96L108 100L96 112H42C39.7909 112 38 110.209 38 108V92C38 89.7909 39.7909 88 42 88Z"
              fill="hsl(var(--success-100))"
            />
            <circle cx="54" cy="100" r="3" fill="hsl(var(--accent-teal))" />
            <circle cx="86" cy="100" r="4" fill="hsl(var(--accent-teal))" />
            <circle cx="96" cy="100" r="2.5" fill="hsl(var(--accent-teal))" />
          </svg>
        </div>

        <div className="space-y-2 max-w-lg">
          <h2 className="text-xl md:text-2xl font-black text-foreground tracking-tight">
            {t('Welcome your new members with Onboarding!')}
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">
            {t(
              'Customize channels and roles for your new members. Give them the perfect starting experience with rules and tailored questions.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-3 pt-1">
          <SettingsButton
            size="sm"
            variant="primary"
            onClick={() => setIsBuilderOpen(true)}
            className="h-9 px-5"
          >
            <Settings className="w-4 h-4" />
            <span>{t('Atur Konfigurasi')}</span>
          </SettingsButton>

          <SettingsButton
            size="sm"
            variant="outline"
            onClick={() => setIsPreviewOpen(true)}
            className="h-9 px-4"
          >
            <Eye className="w-4 h-4" />
            <span>{t('Lihat Live Preview')}</span>
          </SettingsButton>
        </div>
      </div>

      {/* ── Testimonial Quote Card ── */}
      <SettingsCard padding="lg" className="relative max-w-2xl mx-auto space-y-4">
        <span className="text-4xl text-muted-foreground/30 font-serif leading-none block">
          “
        </span>
        <p className="text-xs md:text-sm text-foreground/90 italic leading-relaxed">
          {TESTIMONIALS[currentTestimonialIdx].quote}
        </p>
        <div className="flex items-center justify-between pt-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {TESTIMONIALS[currentTestimonialIdx].author}
          </span>
          <div className="flex items-center gap-1.5">
            <SettingsButton
              size="icon-sm"
              variant="outline"
              onClick={() =>
                setCurrentTestimonialIdx((prev) =>
                  prev === 0 ? TESTIMONIALS.length - 1 : prev - 1
                )
              }
            >
              <ChevronLeft className="w-4 h-4" />
            </SettingsButton>
            <SettingsButton
              size="icon-sm"
              variant="outline"
              onClick={() =>
                setCurrentTestimonialIdx((prev) =>
                  prev === TESTIMONIALS.length - 1 ? 0 : prev + 1
                )
              }
            >
              <ChevronRight className="w-4 h-4" />
            </SettingsButton>
          </div>
        </div>
      </SettingsCard>

      {/* ── 3 Feature Showcase Cards ── */}
      <div className="space-y-12 pt-4">
        {/* Feature 1: Questions & Roles */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Visual Mockup Card */}
          <SettingsCard padding="lg" className="space-y-3">
            <span className="text-xs font-bold text-foreground block">
              {questions[0]?.title || t('What do you want to do in this colony?')}
            </span>
            <div className="space-y-2">
              <SettingsChoiceCard selected className="p-2.5 flex items-center justify-between">
                <span className="text-xs text-foreground font-medium">
                  {questions[0]?.options?.[0]?.label || t('📚 Diskusi dan belajar bersama rekan')}
                </span>
                <span className="size-4 rounded-full border border-primary text-primary flex items-center justify-center text-[10px]">
                  ✓
                </span>
              </SettingsChoiceCard>
              <SettingsChoiceCard className="p-2.5 flex items-center justify-between">
                <span className="text-xs text-foreground/80 font-medium">
                  {questions[0]?.options?.[1]?.label || t('🎮 Main bareng dan ngobrol santai')}
                </span>
                <span className="size-4 rounded-full border border-border" />
              </SettingsChoiceCard>
            </div>
            <p className="text-[10px] text-muted-foreground pt-1">
              {t('Opsi ini otomatis membuka saluran terkait bagi anggota baru.')}
            </p>
          </SettingsCard>

          {/* Copy description */}
          <div className="space-y-2">
            <h3 className="text-base font-bold text-foreground">
              {t('Bantu anggota memilih saluran dan minat favorit')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t(
                'Buat pertanyaan kustom dan biarkan anggota memilih preferensinya saat pertama kali masuk. Praktis dan memberikan sambutan yang personal.'
              )}
            </p>
          </div>
        </div>

        {/* Feature 2: Welcome Message & Guide */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Copy description */}
          <div className="space-y-2 order-2 md:order-1">
            <h3 className="text-base font-bold text-foreground">
              {t('Sapa setiap anggota baru dengan pesan hangat')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t(
                'Tulis pesan sambutan langsung dari pemilik atau tim moderator colony Anda, lengkap dengan panduan orientasi.'
              )}
            </p>
          </div>

          {/* Visual Mockup Card */}
          <SettingsCard padding="lg" className="space-y-3.5 order-1 md:order-2">
            <div className="flex items-start gap-3">
              <CommunityAvatar
                name={activeColony.name}
                size={34}
                className="shrink-0 rounded-full"
              />
              <div className="space-y-1 min-w-0">
                <span className="text-xs font-bold text-foreground block">
                  {tx('{{colony}} Admin 👑', { colony: activeColony.name })}
                </span>
                <p className="text-xs text-foreground/90 leading-relaxed bg-transparent p-3 rounded-xl border border-border">
                  {welcomeMessage}
                </p>
              </div>
            </div>
          </SettingsCard>
        </div>

        {/* Feature 3: Choose starting channels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
          {/* Visual Mockup Card */}
          <SettingsCard padding="lg" className="space-y-2">
            {channels.slice(0, 4).map((c) => {
              const isChecked = startingChannels.includes(c.id);
              return (
                <div
                  key={c.id}
                  onClick={() => toggleStartingChannel(c.id)}
                  className={cn(
                    'flex items-center justify-between p-2.5 rounded-xl border bg-transparent transition-colors cursor-pointer',
                    isChecked ? 'border-primary/60' : 'border-border hover:border-foreground/40'
                  )}
                >
                  <div className="flex items-center gap-2">
                    <Hash className="w-3.5 h-3.5 text-muted-foreground" />
                    <span className="text-xs text-foreground font-medium">
                      {c.name}
                    </span>
                  </div>
                  <SettingsCheckbox
                    checked={isChecked}
                    onCheckedChange={() => toggleStartingChannel(c.id)}
                  />
                </div>
              );
            })}
          </SettingsCard>

          {/* Copy description */}
          <div className="space-y-2">
            <h3 className="text-base font-bold text-foreground">
              {t('Tentukan saluran pembuka bagi anggota baru')}
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t(
                'Hindari anggota baru merasa kewalahan dengan puluhan saluran. Tampilkan saluran penting terlebih dahulu!'
              )}
            </p>
          </div>
        </div>
      </div>

      {/* ── MODAL: Onboarding Setup Builder ── */}
      <Dialog open={isBuilderOpen} onOpenChange={setIsBuilderOpen}>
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
                <span className="text-[10px] text-muted-foreground">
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
                        onClick={() => handleRemoveQuestion(q.id)}
                        className="hover:text-destructive"
                        title={t('Hapus pertanyaan')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </SettingsButton>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {q.options.map((opt) => (
                        <SettingsBadge key={opt.id} tone="foreground" className="text-[11px]">
                          {opt.label}
                        </SettingsBadge>
                      ))}
                    </div>
                  </SettingsCard>
                ))}

                <form onSubmit={handleAddQuestion} className="flex items-center gap-2 pt-1">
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
                  className="flex items-center gap-1.5 cursor-pointer text-[11px] text-muted-foreground"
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
                      onClick={() => handleRemoveRule(idx)}
                      className="hover:text-destructive"
                      title={t('Hapus aturan')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </SettingsButton>
                  </SettingsCard>
                ))}

                <form onSubmit={handleAddRule} className="flex items-center gap-2 pt-1">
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
              onClick={() => setIsBuilderOpen(false)}
            >
              {t('Batal')}
            </SettingsButton>
            <SettingsButton
              variant="primary"
              size="sm"
              onClick={() => handleSaveOnboarding()}
              disabled={isSaving}
              className="px-4"
            >
              {isSaving ? t('Menyimpan...') : t('Simpan Konfigurasi')}
            </SettingsButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
