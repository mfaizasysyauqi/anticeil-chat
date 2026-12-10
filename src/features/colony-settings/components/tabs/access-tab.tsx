import { useState, useEffect } from 'react';
import {
  Lock,
  Mail,
  Globe,
  Plus,
  Trash2,
  ExternalLink,
  AlertCircle,
  HelpCircle,
  Clock,
  UserCheck,
  Users,
  Check,
  X,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsChoiceCard,
  SettingsCard,
  SettingsInput,
  SettingsButton,
  SettingsEmptyState,
  SettingsFilterGroup,
} from '@/components/ui/settings-ui';
import { FloatingSaveBar } from '@/components/ui/floating-save-bar';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n';
import { cn } from '@/lib/utils';
import type { Colony, ColonyAccessSettings, ColonyApplication } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';

interface AccessTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

const EXAMPLE_RULES = [
  'Hormati semua anggota tanpa diskriminasi',
  'Dilarang spamming, promosi tak berizin, atau tautan mencurigakan',
  'Jaga diskusi tetap sesuai topik saluran yang ditentukan',
  'Dilarang membagikan konten dewasa atau yang melanggar hukum',
];

export function AccessTab({
  activeColony,
  onUpdateColony,
  onClose: _onClose,
  t,
}: AccessTabProps) {
  const { t: tx, locale } = useTranslation();
  const initialSettings: ColonyAccessSettings = activeColony.accessSettings || {
    joinMethod: 'invite_only',
    ageRestricted: false,
    rulesEnabled: true,
    rules: [
      t('Be civil and respectful to all members.'),
      t('No spamming, advertising, or self-promotion without permission.'),
      t('Keep discussions in relevant channels.'),
    ],
    screeningQuestions: [
      { id: 'q1', question: t('Mengapa kamu tertarik bergabung dengan colony ini?'), required: true },
    ],
  };

  const [joinMethod, setJoinMethod] = useState<'invite_only' | 'apply' | 'discoverable'>(
    initialSettings.joinMethod || 'invite_only'
  );
  const [ageRestricted, setAgeRestricted] = useState(
    initialSettings.ageRestricted ?? false
  );
  const [rulesEnabled, setRulesEnabled] = useState(
    initialSettings.rulesEnabled ?? true
  );
  const [rules, setRules] = useState<string[]>(
    initialSettings.rules && initialSettings.rules.length > 0
      ? initialSettings.rules
      : [
          t('Be civil and respectful to all members.'),
          t('No spamming, advertising, or self-promotion without permission.'),
          t('Keep discussions in relevant channels.'),
        ]
  );
  const [screeningQuestions, setScreeningQuestions] = useState<Array<{ id: string; question: string; required?: boolean }>>(
    initialSettings.screeningQuestions && initialSettings.screeningQuestions.length > 0
      ? initialSettings.screeningQuestions
      : [{ id: 'q1', question: t('Mengapa kamu tertarik bergabung dengan colony ini?'), required: true }]
  );
  const [newQuestionInput, setNewQuestionInput] = useState('');
  const [newRuleInput, setNewRuleInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Applications Management
  const [applications, setApplications] = useState<ColonyApplication[]>([]);
  const [isLoadingApps, setIsLoadingApps] = useState(false);
  const [appFilter, setAppFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [processingAppId, setProcessingAppId] = useState<string | null>(null);

  // Fetch access settings and applications on mount
  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const live = await colonyApi.getColonyAccess(activeColony.id);
        if (isMounted && live) {
          if (live.joinMethod) setJoinMethod(live.joinMethod);
          if (live.ageRestricted !== undefined) setAgeRestricted(live.ageRestricted);
          if (live.rulesEnabled !== undefined) setRulesEnabled(live.rulesEnabled);
          if (live.rules && live.rules.length > 0) setRules(live.rules);
          if (live.screeningQuestions && live.screeningQuestions.length > 0) {
            setScreeningQuestions(live.screeningQuestions);
          }
        }
      } catch (err) {
        console.error('Failed to load live colony access settings', err);
      }

      setIsLoadingApps(true);
      try {
        const apps = await colonyApi.getColonyApplications(activeColony.id);
        if (isMounted) {
          setApplications(apps);
        }
      } catch (err) {
        console.error('Failed to load colony applications', err);
      } finally {
        if (isMounted) setIsLoadingApps(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [activeColony.id]);

  // Check if dirty
  const isDirty =
    joinMethod !== (initialSettings.joinMethod || 'invite_only') ||
    ageRestricted !== (initialSettings.ageRestricted ?? false) ||
    rulesEnabled !== (initialSettings.rulesEnabled ?? true) ||
    JSON.stringify(rules) !== JSON.stringify(initialSettings.rules || []) ||
    JSON.stringify(screeningQuestions) !== JSON.stringify(initialSettings.screeningQuestions || []);

  const handleAddRule = (text?: string) => {
    const toAdd = (text || newRuleInput).trim();
    if (!toAdd) return;
    if (rules.includes(toAdd)) {
      toast.info(t('Aturan ini sudah ada dalam daftar'));
      return;
    }
    setRules((prev) => [...prev, toAdd]);
    if (!text) setNewRuleInput('');
  };

  const handleRemoveRule = (index: number) => {
    setRules((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddQuestion = () => {
    const q = newQuestionInput.trim();
    if (!q) return;
    const newId = `q_${Date.now()}`;
    setScreeningQuestions((prev) => [...prev, { id: newId, question: q, required: true }]);
    setNewQuestionInput('');
  };

  const handleRemoveQuestion = (id: string) => {
    setScreeningQuestions((prev) => prev.filter((q) => q.id !== id));
  };

  const handleToggleQuestionRequired = (id: string) => {
    setScreeningQuestions((prev) =>
      prev.map((q) => (q.id === id ? { ...q, required: !q.required } : q))
    );
  };

  const handleApproveApplication = async (appId: string) => {
    setProcessingAppId(appId);
    try {
      await colonyApi.approveColonyApplication(activeColony.id, appId);
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: 'approved' } : a))
      );
      toast.success(t('Permohonan berhasil disetujui'));
    } catch {
      toast.error(t('Gagal menyetujui permohonan'));
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleRejectApplication = async (appId: string) => {
    setProcessingAppId(appId);
    try {
      await colonyApi.rejectColonyApplication(activeColony.id, appId);
      setApplications((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: 'rejected' } : a))
      );
      toast.info(t('Permohonan telah ditolak'));
    } catch {
      toast.error(t('Gagal menolak permohonan'));
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleReset = () => {
    setJoinMethod(initialSettings.joinMethod || 'invite_only');
    setAgeRestricted(initialSettings.ageRestricted ?? false);
    setRulesEnabled(initialSettings.rulesEnabled ?? true);
    setRules(
      initialSettings.rules && initialSettings.rules.length > 0
        ? initialSettings.rules
        : [
            'Be civil and respectful to all members.',
            'No spamming, advertising, or self-promotion without permission.',
            'Keep discussions in relevant channels.',
          ]
    );
    setScreeningQuestions(
      initialSettings.screeningQuestions && initialSettings.screeningQuestions.length > 0
        ? initialSettings.screeningQuestions
        : [{ id: 'q1', question: 'Mengapa kamu tertarik bergabung dengan colony ini?', required: true }]
    );
    setNewRuleInput('');
    setNewQuestionInput('');
  };

  const handleSave = async () => {
    setIsSaving(true);
    const updatedPayload: ColonyAccessSettings = {
      joinMethod,
      ageRestricted,
      rulesEnabled,
      rules,
      screeningQuestions,
    };

    try {
      await colonyApi.updateColonyAccess(activeColony.id, updatedPayload);
      await onUpdateColony(activeColony.id, {
        accessSettings: updatedPayload,
      });
      toast.success(t('Pengaturan akses berhasil disimpan'));
    } catch {
      toast.error(t('Gagal menyimpan pengaturan akses'));
    } finally {
      setIsSaving(false);
    }
  };

  const filteredApplications = applications.filter((a) => {
    if (appFilter === 'all') return true;
    return a.status === appFilter;
  });

  const pendingCount = applications.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-8 w-full">
      <SettingsPageHeader
        title={t('Access & Membership')}
        badge={
          <SettingsBadge tone="primary" className="text-[11px] font-mono">
            {t('Gatekeeper')}
          </SettingsBadge>
        }
        description={t('Atur metode verifikasi masuk, permohonan keanggotaan, dan kepatuhan aturan colony.')}
      />

      {/* SECTION 1: How can people join your colony? */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            {t('How can people join your colony?')}
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t('Keep your colony private, or open it up for more people to join.')}{' '}
            <button
              type="button"
              onClick={() =>
                toast.info(
                  t('Invite Only membutuhkan tautan undangan, Apply to Join menyaring anggota via formulir & persetujuan moderator, sedangkan Discoverable membuka akses publik via Eksplorasi.'),
                )
              }
              className="text-primary hover:underline cursor-pointer inline-flex items-center gap-0.5 font-medium"
            >
              {t('Learn More')} <ExternalLink className="w-3 h-3 inline" />
            </button>
          </p>
        </div>

        {/* 3 Option Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(
            [
              {
                id: 'invite_only',
                icon: <Lock className="w-4 h-4 text-primary" />,
                title: t('Invite Only'),
                desc: t('People can join your colony directly with an invite'),
                badge: 0,
              },
              {
                id: 'apply',
                icon: <Mail className="w-4 h-4 text-primary" />,
                title: t('Apply to Join'),
                desc: t('People must submit an application and be approved to join'),
                badge: pendingCount,
              },
              {
                id: 'discoverable',
                icon: <Globe className="w-4 h-4 text-primary" />,
                title: t('Discoverable'),
                desc: t('Anyone can join your colony directly through Colony Discovery'),
                badge: 0,
              },
            ] as const
          ).map((opt) => {
            const isSelected = joinMethod === opt.id;
            return (
              <SettingsChoiceCard
                key={opt.id}
                selected={isSelected}
                onClick={() => setJoinMethod(opt.id)}
                className="p-4 flex flex-col justify-between relative"
              >
                {opt.badge > 0 && (
                  <SettingsBadge
                    tone="primary"
                    className="absolute -top-2 right-2 bg-background text-[10px] font-bold"
                  >
                    {opt.badge}
                  </SettingsBadge>
                )}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="w-8 h-8 rounded-lg border border-border bg-transparent flex items-center justify-center">
                      {opt.icon}
                    </div>
                    <div
                      className={cn(
                        'w-4 h-4 rounded-full border flex items-center justify-center transition-colors bg-transparent',
                        isSelected ? 'border-primary' : 'border-border',
                      )}
                    >
                      {isSelected && (
                        <div className="w-2 h-2 rounded-full bg-primary" />
                      )}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">
                      {opt.title}
                    </h4>
                    <p className="text-[11px] text-muted-foreground leading-relaxed mt-1">
                      {opt.desc}
                    </p>
                  </div>
                </div>
              </SettingsChoiceCard>
            );
          })}
        </div>
      </div>

      <div className="border-t border-border/60" />

      {/* SECTION 2: Membership Screening Questions */}
      {joinMethod === 'apply' && (
        <div className="space-y-4 animate-in fade-in-50">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-primary" />
                <span>{t('Screening Questions (Pertanyaan Seleksi Masuk)')}</span>
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t('Pertanyaan yang wajib dijawab calon anggota sebelum mengajukan permohonan bergabung.')}
              </p>
            </div>
          </div>

          <SettingsCard padding="md" className="space-y-3">
            <div className="flex items-center gap-2">
              <SettingsInput
                value={newQuestionInput}
                onChange={(e) => setNewQuestionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddQuestion();
                  }
                }}
                placeholder={t('Contoh: Mengapa kamu tertarik bergabung dengan kami?')}
              />
              <SettingsButton
                variant="primary"
                size="default"
                onClick={handleAddQuestion}
                disabled={!newQuestionInput.trim()}
                className="shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Tambah')}</span>
              </SettingsButton>
            </div>

            <div className="space-y-2 pt-2">
              {screeningQuestions.length === 0 ? (
                <SettingsEmptyState
                  className="py-5"
                  description={t('Belum ada pertanyaan seleksi. Tambahkan pertanyaan di atas.')}
                />
              ) : (
                screeningQuestions.map((q, idx) => (
                  <div
                    key={q.id || idx}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-lg border border-border bg-transparent hover:border-foreground/45 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-xs font-bold text-muted-foreground font-mono shrink-0">
                        Q{idx + 1}.
                      </span>
                      <span className="text-xs text-foreground font-medium truncate">
                        {q.question}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleQuestionRequired(q.id)}
                        className={cn(
                          'text-[10px] px-2 py-0.5 rounded border bg-transparent transition-colors cursor-pointer',
                          q.required
                            ? 'border-primary/60 text-primary font-semibold'
                            : 'border-border text-muted-foreground hover:text-foreground',
                        )}
                      >
                        {q.required ? t('Wajib') : t('Opsional')}
                      </button>
                      <SettingsButton
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => handleRemoveQuestion(q.id)}
                        className="hover:text-destructive hover:border-destructive/40"
                        title={t('Hapus pertanyaan')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </SettingsButton>
                    </div>
                  </div>
                ))
              )}
            </div>
          </SettingsCard>

          {/* Membership Applications Section */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="space-y-0.5">
                <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  <span>{t('Permohonan Masuk Menunggu Persetujuan')}</span>
                  {pendingCount > 0 && (
                    <SettingsBadge tone="primary">
                      {tx('{{count}} Menunggu', { count: pendingCount })}
                    </SettingsBadge>
                  )}
                </h4>
                <p className="text-xs text-muted-foreground">
                  {t('Tinjau jawaban calon anggota dan tentukan penerimaan atau penolakan.')}
                </p>
              </div>

              <SettingsFilterGroup
                value={appFilter}
                onChange={(val) => setAppFilter(val)}
                options={[
                  { value: 'all', label: t('Semua') },
                  { value: 'pending', label: t('menunggu') },
                  { value: 'approved', label: t('disetujui') },
                  { value: 'rejected', label: t('ditolak') },
                ]}
              />
            </div>

            <div className="space-y-2.5">
              {isLoadingApps ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  {t('Memuat daftar permohonan...')}
                </div>
              ) : filteredApplications.length === 0 ? (
                <SettingsEmptyState
                  icon={<UserCheck className="w-5 h-5" />}
                  title={t('Tidak ada permohonan keanggotaan')}
                  description={
                    appFilter === 'pending'
                      ? t('Semua permohonan telah ditindaklanjuti.')
                      : t('Belum ada pengguna yang mengajukan permohonan.')
                  }
                />
              ) : (
                filteredApplications.map((app) => (
                  <SettingsCard
                    key={app.id}
                    padding="md"
                    className="space-y-3 hover:border-foreground/45"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar className="w-8 h-8 border border-border shrink-0">
                          <AvatarImage src={app.userAvatar || undefined} />
                          <AvatarFallback className="text-[11px] font-bold bg-transparent border border-primary/50 text-primary">
                            {app.userName.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-foreground truncate">
                              {app.userName}
                            </span>
                            <span className="text-[10px] text-muted-foreground font-mono">
                              {tx('ID: {{id}}', { id: app.userId.substring(0, 8) })}
                            </span>
                          </div>
                          <span className="text-[10px] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Clock className="w-3 h-3 inline" />
                            {new Date(app.createdAt).toLocaleString(locale === 'en' ? 'en-US' : 'id-ID', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <SettingsBadge
                          tone={
                            app.status === 'pending'
                              ? 'primary'
                              : app.status === 'approved'
                                ? 'success'
                                : 'destructive'
                          }
                          className="capitalize"
                        >
                          {app.status}
                        </SettingsBadge>

                        {app.status === 'pending' && (
                          <div className="flex items-center gap-1.5 ml-1">
                            <SettingsButton
                              size="xs"
                              variant="primary"
                              onClick={() => handleApproveApplication(app.id)}
                              disabled={processingAppId === app.id}
                            >
                              <Check className="w-3 h-3" />
                              <span>{t('Setujui')}</span>
                            </SettingsButton>
                            <SettingsButton
                              size="xs"
                              variant="destructive"
                              onClick={() => handleRejectApplication(app.id)}
                              disabled={processingAppId === app.id}
                            >
                              <X className="w-3 h-3" />
                              <span>{t('Tolak')}</span>
                            </SettingsButton>
                          </div>
                        )}
                      </div>
                    </div>

                    {app.answers && Object.keys(app.answers).length > 0 && (
                      <div className="p-2.5 rounded-lg bg-transparent border border-border/60 space-y-1.5 text-xs">
                        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider block">
                          {t('Jawaban Seleksi:')}
                        </span>
                        {Object.entries(app.answers).map(([key, val]) => (
                          <div key={key} className="space-y-0.5">
                            <p className="text-[11px] text-muted-foreground font-medium">
                              {key}:
                            </p>
                            <p className="text-xs text-foreground pl-2 border-l border-primary/50 leading-relaxed">
                              {val}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </SettingsCard>
                ))
              )}
            </div>
          </div>

          <div className="border-t border-border/60" />
        </div>
      )}

      {/* SECTION 3: Age-Restricted Colony */}
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-1 pr-4">
          <h3 className="text-sm font-semibold text-foreground">
            {t('Age-Restricted Colony')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t('Users will need to confirm they are over the legal age to view the content in this colony.')}{' '}
            <span className="text-primary hover:underline cursor-pointer inline-flex items-center gap-0.5">
              {t('Learn more.')}
            </span>
          </p>
        </div>
        <Switch
          checked={ageRestricted}
          onCheckedChange={setAgeRestricted}
          className="shrink-0"
        />
      </div>

      <div className="border-t border-border/60" />

      {/* SECTION 4: Colony Rules */}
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
            onCheckedChange={setRulesEnabled}
            className="shrink-0"
          />
        </div>

        {rulesEnabled && (
          <SettingsCard padding="md" className="space-y-4 animate-in fade-in-50">
            <div className="flex items-center gap-2">
              <SettingsInput
                value={newRuleInput}
                onChange={(e) => setNewRuleInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddRule();
                  }
                }}
                placeholder={t('Enter a rule...')}
              />
              <SettingsButton
                variant="primary"
                size="default"
                onClick={() => handleAddRule()}
                disabled={!newRuleInput.trim()}
                className="shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('Add a rule')}</span>
              </SettingsButton>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold text-muted-foreground">
                {t('Example rules:')}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_RULES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => handleAddRule(example)}
                    className="text-[11px] px-2.5 py-1 rounded-md border border-border bg-transparent hover:border-foreground/45 text-foreground transition-colors cursor-pointer"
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
                      onClick={() => handleRemoveRule(idx)}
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

      <FloatingSaveBar
        open={isDirty}
        message={t('Careful — you have unsaved changes!')}
        icon={<AlertCircle className="w-4 h-4 text-primary shrink-0" />}
        onReset={handleReset}
        onSave={handleSave}
        saveLabel={t('Save Changes')}
        isSaving={isSaving}
      />
    </div>
  );
}
