import { useState, useEffect } from 'react';
import {
  AlertCircle,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
} from '@/shared/ui/settings-ui';
import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { Switch } from '@/shared/ui/switch';
import { toast } from 'sonner';
import type { Colony, ColonyAccessSettings, ColonyJoinRequest } from '@/core/types';
import { colonyApi } from '@/shared/api/colonies/colonies-api';
import { AccessJoinMethodSection } from '@/features/colony-settings/presentation/components/tabs/access/access-join-method-section';
import { AccessScreeningQuestionsSection } from '@/features/colony-settings/presentation/components/tabs/access/access-screening-questions-section';
import { AccessJoinRequestsSection } from '@/features/colony-settings/presentation/components/tabs/access/access-join-requests-section';
import { AccessRulesSection } from '@/features/colony-settings/presentation/components/tabs/access/access-rules-section';

interface AccessTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AccessTab({
  activeColony,
  onUpdateColony,
  onClose: _onClose,
  t,
}: AccessTabProps) {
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
  const [joinRequests, setJoinRequests] = useState<ColonyJoinRequest[]>([]);
  const [isLoadingRequests, setIsLoadingApps] = useState(false);
  const [requestFilter, setAppFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [processingRequestId, setProcessingAppId] = useState<string | null>(null);

  // Fetch access settings and joinRequests on mount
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
        const requests = await colonyApi.getJoinRequests(activeColony.id);
        if (isMounted) {
          setJoinRequests(requests);
        }
      } catch (err) {
        console.error('Failed to load colony joinRequests', err);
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

  const handleApproveJoinRequest = async (appId: string) => {
    setProcessingAppId(appId);
    try {
      await colonyApi.approveJoinRequest(activeColony.id, appId);
      setJoinRequests((prev) =>
        prev.map((a) => (a.id === appId ? { ...a, status: 'approved' } : a))
      );
      toast.success(t('Permohonan berhasil disetujui'));
    } catch {
      toast.error(t('Gagal menyetujui permohonan'));
    } finally {
      setProcessingAppId(null);
    }
  };

  const handleRejectJoinRequest = async (appId: string) => {
    setProcessingAppId(appId);
    try {
      await colonyApi.rejectJoinRequest(activeColony.id, appId);
      setJoinRequests((prev) =>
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

  const filteredJoinRequests = joinRequests.filter((a) => {
    if (requestFilter === 'all') return true;
    return a.status === requestFilter;
  });

  const pendingCount = joinRequests.filter((a) => a.status === 'pending').length;

  return (
    <div className="space-y-8 w-full">
      <SettingsPageHeader
        title={t('Access & Membership')}
        badge={
          <SettingsBadge tone="primary" className="text-2xs font-mono">
            {t('Gatekeeper')}
          </SettingsBadge>
        }
        description={t('Atur metode verifikasi masuk, permohonan keanggotaan, dan kepatuhan aturan colony.')}
      />

      <AccessJoinMethodSection
        joinMethod={joinMethod}
        onJoinMethodChange={setJoinMethod}
        pendingCount={pendingCount}
        t={t}
      />

      <div className="border-t border-border/60" />

      {joinMethod === 'apply' && (
        <div className="space-y-4 animate-in fade-in-50">
          <AccessScreeningQuestionsSection
            newQuestionInput={newQuestionInput}
            onNewQuestionInputChange={setNewQuestionInput}
            onAddQuestion={handleAddQuestion}
            screeningQuestions={screeningQuestions}
            onToggleQuestionRequired={handleToggleQuestionRequired}
            onRemoveQuestion={handleRemoveQuestion}
            t={t}
          />

          <AccessJoinRequestsSection
            pendingCount={pendingCount}
            requestFilter={requestFilter}
            onAppFilterChange={setAppFilter}
            isLoadingRequests={isLoadingRequests}
            filteredJoinRequests={filteredJoinRequests}
            processingRequestId={processingRequestId}
            onApprove={handleApproveJoinRequest}
            onReject={handleRejectJoinRequest}
            t={t}
          />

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

      <AccessRulesSection
        rulesEnabled={rulesEnabled}
        onRulesEnabledChange={setRulesEnabled}
        newRuleInput={newRuleInput}
        onNewRuleInputChange={setNewRuleInput}
        onAddRule={handleAddRule}
        rules={rules}
        onRemoveRule={handleRemoveRule}
        t={t}
      />

      <FloatingSaveBar
        open={isDirty}
        message={t('Careful — you have unsaved changes!')}
        icon={<AlertCircle className="size-4 text-primary shrink-0" />}
        onReset={handleReset}
        onSave={handleSave}
        saveLabel={t('Save Changes')}
        isSaving={isSaving}
      />
    </div>
  );
}

