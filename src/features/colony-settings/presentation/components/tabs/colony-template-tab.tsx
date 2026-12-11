import { useState } from 'react';
import {
  Layers,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Hash,
  Volume2,
  LayoutGrid,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsCard,
  SettingsField,
  SettingsInput,
  SettingsTextarea,
  SettingsButton,
  SettingsBadge,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { Colony, ColonyChannel } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';

interface ColonyTemplateTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export type ServerTemplateTabProps = ColonyTemplateTabProps;

export function ColonyTemplateTab({
  activeColony,
  channels = [],
  onUpdateColony,
  t,
}: ColonyTemplateTabProps) {
  const [templateName, setTemplateName] = useState(
    activeColony.templateSettings?.name || `${activeColony.name} Template`
  );
  const [templateDescription, setTemplateDescription] = useState(
    activeColony.templateSettings?.description ||
      t('Templat resmi untuk {{colony}}, lengkap dengan struktur channel, permission, dan peran.', { colony: activeColony.name })
  );
  const [templateCode, _setTemplateCode] = useState(
    activeColony.templateSettings?.code || `tpl-${activeColony.id.substring(0, 6)}`
  );
  const [isCopied, setIsCopied] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const templateUrl = `${window.location.origin}/template/${templateCode}`;

  const textChannels = channels.filter((c) => c.type === 'text' || !c.type);
  const voiceChannels = channels.filter((c) => c.type === 'voice');
  const otherChannels = channels.filter((c) => c.type === 'forum' || c.type === 'kanban');

  const handleCopyLink = () => {
    navigator.clipboard.writeText(templateUrl);
    setIsCopied(true);
    toast.success(t('Tautan templat colony berhasil disalin! 📋'));
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleSyncTemplate = async () => {
    setIsSyncing(true);
    try {
      await colonyApi.syncColonyTemplate(activeColony.id, {
        name: templateName,
        description: templateDescription,
        code: templateCode,
      });

      const updatedSettings = {
        name: templateName,
        description: templateDescription,
        code: templateCode,
        lastSyncedAt: new Date().toISOString(),
      };

      await onUpdateColony(activeColony.id, {
        templateSettings: updatedSettings,
      });
      toast.success(t('Templat colony berhasil disinkronkan dengan konfigurasi terbaru! 🚀'));
    } catch {
      toast.error(t('Gagal menyinkronkan templat colony'));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteTemplate = async () => {
    setIsDeleting(true);
    try {
      await colonyApi.deleteColonyTemplate(activeColony.id);
      await onUpdateColony(activeColony.id, {
        templateSettings: undefined,
      });
      toast.info(t('Tautan templat colony telah dihapus.'));
    } catch {
      toast.error(t('Gagal menghapus templat colony'));
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6 w-full text-foreground">
      <SettingsPageHeader
        icon={<Layers className="w-5 h-5 text-primary" />}
        title={t('Colony Template & Blueprint')}
        description={t(
          'Templat colony memungkinkan siapapun membuat colony persis seperti ini! Perubahan baru tidak akan mengubah tautan templat Anda sampai Anda melakukan sinkronisasi manual.'
        )}
      />

      {/* Main Configuration Card */}
      <SettingsCard padding="lg" className="space-y-5">
        <SettingsField label={t('Judul Templat')}>
          <SettingsInput
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
            placeholder={t('Contoh: Gaming Hub Starter Pack')}
          />
        </SettingsField>

        <SettingsField label={t('Deskripsi Templat')}>
          <SettingsTextarea
            value={templateDescription}
            onChange={(e) => setTemplateDescription(e.target.value)}
            rows={2}
            placeholder={t('Jelaskan tujuan dan fitur utama templat colony ini...')}
          />
        </SettingsField>

        <SettingsField label={t('Tautan Templat Publik')}>
          <div className="flex items-center gap-2">
            <SettingsInput
              readOnly
              value={templateUrl}
              className="flex-1 font-mono select-all"
            />
            <SettingsButton
              variant={isCopied ? 'success' : 'primary'}
              size="default"
              onClick={handleCopyLink}
              className="shrink-0"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{t('Tersalin!')}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>{t('Salin Tautan')}</span>
                </>
              )}
            </SettingsButton>
          </div>
          {activeColony.templateSettings?.lastSyncedAt && (
            <p className="text-xss text-muted-foreground italic pt-0.5">
              {t('Terakhir disinkronkan:')}{' '}
              {new Date(activeColony.templateSettings.lastSyncedAt).toLocaleString('id-ID')}
            </p>
          )}
        </SettingsField>

        <div className="flex items-center justify-between pt-3 border-t border-border/60">
          <SettingsButton
            variant="destructive"
            size="sm"
            onClick={handleDeleteTemplate}
            disabled={isDeleting}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{isDeleting ? t('Menghapus...') : t('Hapus Templat')}</span>
          </SettingsButton>

          <SettingsButton
            variant="primary"
            size="sm"
            onClick={handleSyncTemplate}
            disabled={isSyncing}
          >
            <RefreshCw className={cn('w-3.5 h-3.5', isSyncing && 'animate-spin')} />
            <span>{isSyncing ? t('Menyinkronkan...') : t('Sinkronkan Templat')}</span>
          </SettingsButton>
        </div>
      </SettingsCard>

      {/* Snapshot Preview Card */}
      <SettingsCard padding="lg" className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-2xs font-bold text-muted-foreground uppercase tracking-wider block">
            {t('Komposisi Blueprint Colony')}
          </span>
          <SettingsBadge tone="primary">
            {channels.length} {t('Saluran')}
          </SettingsBadge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <SettingsCard padding="sm" className="flex items-center gap-3">
            <div className="p-2 rounded-lg border border-primary/50 text-primary bg-transparent">
              <Hash className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground block">
                {textChannels.length}
              </span>
              <span className="text-xss text-muted-foreground">{t('Saluran Teks')}</span>
            </div>
          </SettingsCard>

          <SettingsCard padding="sm" className="flex items-center gap-3">
            <div className="p-2 rounded-lg border border-success/50 text-success bg-transparent">
              <Volume2 className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground block">
                {voiceChannels.length}
              </span>
              <span className="text-xss text-muted-foreground">{t('Saluran Suara')}</span>
            </div>
          </SettingsCard>

          <SettingsCard padding="sm" className="flex items-center gap-3">
            <div className="p-2 rounded-lg border border-border text-foreground bg-transparent">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <div>
              <span className="text-sm font-bold text-foreground block">
                {otherChannels.length}
              </span>
              <span className="text-xss text-muted-foreground">{t('Forum & Kanban')}</span>
            </div>
          </SettingsCard>
        </div>

        <div className="pt-2 space-y-1.5">
          <span className="text-2xs font-semibold text-muted-foreground block">
            {t('Pratinjau Saluran yang Tersemat dalam Templat:')}
          </span>
          <div className="max-h-40 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between p-2 rounded-lg border border-border/60 bg-transparent text-xs text-foreground"
              >
                <div className="flex items-center gap-2 truncate">
                  {ch.type === 'voice' ? (
                    <Volume2 className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : ch.type === 'kanban' ? (
                    <LayoutGrid className="w-3.5 h-3.5 text-muted-foreground" />
                  ) : (
                    <Hash className="w-3.5 h-3.5 text-muted-foreground" />
                  )}
                  <span className="truncate">{ch.name}</span>
                </div>
                <span className="text-xss text-muted-foreground font-mono uppercase">
                  {ch.category || t('CHANNELS')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </SettingsCard>
    </div>
  );
}

export const ServerTemplateTab = ColonyTemplateTab;
