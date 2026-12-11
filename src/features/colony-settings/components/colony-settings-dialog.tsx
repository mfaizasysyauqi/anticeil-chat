import { useState, useEffect } from 'react';
import { Trash2, LogOut } from 'lucide-react';
import { TwoPaneSettingsDialog } from '@/shared/ui/two-pane-settings-dialog';
import { buildColonyNavGroups } from './colony-settings-nav';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { colonyApi } from '@/chat/chat-api';
import { ColonyIcon } from '@/features/colonies/components/colony-icon';
import type {
  Colony,
  ColonyMember,
  CommunityCustomRole,
  CommunityInvite,
  ColonyBan,
  CommunityAuditEntry,
  ColonyStats,
  CommunityCustomEmoji,
  ColonyChannel,
} from '@/chat/chat-types';
import { ColonySettingsTabContent } from './colony-settings-tab-content';
import { ColonySettingsBanDialog } from './colony-settings-ban-dialog';

export type ColonySettingsSection =
  | 'profile'
  | 'colony-tag'
  | 'engagement'
  | 'boost'
  | 'enterprise-sso'
  | 'emoji'
  | 'stickers'
  | 'soundboard'
  | 'members'
  | 'roles'
  | 'invites'
  | 'access'
  | 'integrations'
  | 'app-directory'
  | 'safety-setup'
  | 'audit-log'
  | 'bans'
  | 'community-overview'
  | 'onboarding'
  | 'server-insights'
  | 'server-template'
  | 'delete-server'
  | 'delete';

interface ColonySettingsDialogProps {
  isOpen: boolean;
  onClose: () => void;
  activeColony: Colony | null;
  currentUser: ColonyMember | null;
  members: ColonyMember[];
  channels: ColonyChannel[];
  initialSection?: ColonySettingsSection;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onDeleteHub: (hub: Colony) => void;
  onLeaveHub?: (hub: Colony) => void;
  onOpenWebhooks?: () => void;
  onUpdateMembers?: (updater: (prev: ColonyMember[]) => ColonyMember[]) => void;
  onNavigateToApps?: () => void;
}

export function ColonySettingsDialog({
  isOpen,
  onClose,
  activeColony,
  currentUser,
  members,
  channels,
  initialSection = 'profile',
  onUpdateColony,
  onDeleteHub,
  onLeaveHub,
  onOpenWebhooks,
  onUpdateMembers,
  onNavigateToApps,
}: ColonySettingsDialogProps) {
  const { t } = useTranslation();

  const [serverSettingsSection, setColonySettingsSection] = useState<ColonySettingsSection>(
    initialSection || 'profile'
  );

  const handleNavigateSection = (sec: string) => {
    setColonySettingsSection(sec as ColonySettingsSection);
  };

  useEffect(() => {
    if (isOpen && initialSection) {
      setColonySettingsSection(initialSection);
    }
  }, [isOpen, initialSection]);

  const [serverSettingsEditName, setServerSettingsEditName] = useState('');
  const [serverSettingsEditDesc, setServerSettingsEditDesc] = useState('');
  const [serverSettingsEditColor, setServerSettingsEditColor] = useState('bg-accent-indigo');
  const [serverSettingsEditIconUrl, setServerSettingsEditIconUrl] = useState('');

  const [serverTags, setServerTags] = useState<string[]>([]);
  const [serverEmojis, setServerEmojis] = useState<CommunityCustomEmoji[]>([]);
  const [serverStats, setServerStats] = useState<ColonyStats | null>(null);
  const [serverInvites, setServerInvites] = useState<CommunityInvite[]>([]);
  const [serverBans, setServerBans] = useState<ColonyBan[]>([]);
  const [serverRoles, setServerRoles] = useState<CommunityCustomRole[]>([]);
  const [serverAuditLogs, setServerAuditLogs] = useState<CommunityAuditEntry[]>([]);

  // Ban dialog sub-flow
  const [isBanningUser, setIsBanningUser] = useState(false);
  const [banTargetMember, setBanTargetMember] = useState<ColonyMember | null>(null);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banDeleteDays, setBanDeleteDays] = useState<string>('0');

  const isOwner = Boolean(
    activeColony?.role === 'owner' ||
    (currentUser?.id && activeColony?.ownerId && String(activeColony.ownerId) === String(currentUser.id)) ||
    currentUser?.role === 'owner' ||
    currentUser?.platformRole === 'ADMIN'
  );
  const isAdmin = Boolean(isOwner || activeColony?.role === 'admin' || currentUser?.role === 'admin');
  const isOwnerOrAdmin = isOwner || isAdmin;

  // Load sub-data on open
  useEffect(() => {
    if (!isOpen || !activeColony) return;
    let mounted = true;
    setServerSettingsEditName(activeColony.name || '');
    setServerSettingsEditDesc(activeColony.description || '');
    setServerSettingsEditColor(activeColony.color || 'bg-accent-indigo');
    setServerSettingsEditIconUrl(activeColony.iconUrl || '');
    setServerTags(activeColony.tags || ['komunitas', 'anticeil']);
    setServerEmojis(
      activeColony.emojis || [
        { id: '1', name: 'rocket', char: '🚀' },
        { id: '2', name: 'fire', char: '🔥' },
        { id: '3', name: 'robot', char: '🤖' },
      ],
    );

    const loadData = async () => {
      const [rolesRes, invitesRes, bansRes, auditRes, statsRes] = await Promise.all([
        colonyApi.getRoles(activeColony.id).catch(() => []),
        isOwnerOrAdmin ? colonyApi.getInvites(activeColony.id).catch(() => []) : Promise.resolve([]),
        isOwnerOrAdmin ? colonyApi.getBans(activeColony.id).catch(() => []) : Promise.resolve([]),
        isOwnerOrAdmin ? colonyApi.getAuditLog(activeColony.id).catch(() => []) : Promise.resolve([]),
        isOwnerOrAdmin ? colonyApi.getHubStats(activeColony.id).catch(() => null) : Promise.resolve(null),
      ]);
      if (!mounted) return;
      setServerRoles(rolesRes || []);
      setServerInvites(invitesRes || []);
      setServerBans(bansRes || []);
      setServerAuditLogs(auditRes || []);
      setServerStats(statsRes || null);
    };
    loadData();
    return () => {
      mounted = false;
    };
  }, [isOpen, activeColony?.id, isOwnerOrAdmin]);

  if (!isOpen || !activeColony) return null;

  const isCommunityEnabled = Boolean(activeColony?.communitySettings?.enabled);

  const colonyGroups = buildColonyNavGroups({
    activeColonyName: activeColony?.name,
    isOwnerOrAdmin,
    isCommunityEnabled,
    t,
  });

  const handleInitiateBan = (member: ColonyMember) => {
    setBanTargetMember(member);
    setBanReasonInput('Melanggar aturan komunitas colony');
    setIsBanningUser(true);
  };

  const handleConfirmBan = async () => {
    if (!activeColony || !banTargetMember) return;
    const targetName = banTargetMember.name;
    const targetId = banTargetMember.id;
    try {
      const banned = await colonyApi.banUser(activeColony.id, {
        userId: targetId,
        userName: targetName,
        userEmail: banTargetMember.email,
        reason: banReasonInput,
        deleteMessageDays: Number(banDeleteDays || 0),
      });
      setServerBans((prev) => [banned, ...prev.filter((b) => b.userId !== targetId)]);
      onUpdateMembers?.((prev) => prev.filter((m) => m.id !== targetId));
      setIsBanningUser(false);
      setBanTargetMember(null);
      setBanReasonInput('');
      setBanDeleteDays('0');
      toast.success(t('{{name}} telah diblokir dari server 🚫', { name: targetName }));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memblokir anggota.'));
    }
  };

  return (
    <>
      <TwoPaneSettingsDialog
        open={isOpen}
        onOpenChange={(open) => !open && onClose()}
        title={t('Pengaturan Colony')}
        groups={colonyGroups}
        activeSection={serverSettingsSection}
        onSectionChange={(id) => {
          setColonySettingsSection(id as ColonySettingsSection);
        }}
        initialMobileView={initialSection && initialSection !== 'profile' ? 'detail' : 'menu'}
        sidebarHeader={
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-sidebar-accent/50 border border-sidebar-border">
            <div className="size-8 rounded-[10px] bg-sidebar-accent border border-sidebar-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-semibold text-xs text-foreground">
              {activeColony && <ColonyIcon hub={activeColony} className="rounded-none" />}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-foreground truncate">
                {activeColony?.name || t('Colony')}
              </div>
              <div className="text-xss text-muted-foreground truncate">
                {members.length} {t('Anggota')}
              </div>
            </div>
          </div>
        }
        footerAction={
          isOwnerOrAdmin ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onDeleteHub(activeColony);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>{t('Hapus Colony')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                if (activeColony) onLeaveHub?.(activeColony);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer text-left"
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span>{t('Tinggalkan Colony')}</span>
            </button>
          )
        }
      >
        <ColonySettingsTabContent
          section={serverSettingsSection}
          activeColony={activeColony}
          currentUser={currentUser}
          members={members}
          channels={channels}
          t={t}
          onUpdateColony={onUpdateColony}
          onClose={onClose}
          onDeleteHub={onDeleteHub}
          onNavigateSection={handleNavigateSection}
          onUpdateMembers={onUpdateMembers}
          onNavigateToApps={onNavigateToApps}
          onOpenWebhooks={onOpenWebhooks}
          onInitiateBan={handleInitiateBan}
          isOwnerOrAdmin={isOwnerOrAdmin}
          serverTags={serverTags}
          setServerTags={setServerTags}
          serverSettingsEditName={serverSettingsEditName}
          setServerSettingsEditName={setServerSettingsEditName}
          serverSettingsEditDesc={serverSettingsEditDesc}
          setServerSettingsEditDesc={setServerSettingsEditDesc}
          serverSettingsEditColor={serverSettingsEditColor}
          setServerSettingsEditColor={setServerSettingsEditColor}
          serverSettingsEditIconUrl={serverSettingsEditIconUrl}
          setServerSettingsEditIconUrl={setServerSettingsEditIconUrl}
          serverEmojis={serverEmojis}
          setServerEmojis={setServerEmojis}
          serverStats={serverStats}
          setServerStats={setServerStats}
          serverInvites={serverInvites}
          setServerInvites={setServerInvites}
          serverBans={serverBans}
          setServerBans={setServerBans}
          serverRoles={serverRoles}
          setServerRoles={setServerRoles}
          serverAuditLogs={serverAuditLogs}
          setServerAuditLogs={setServerAuditLogs}
        />
      </TwoPaneSettingsDialog>

      <ColonySettingsBanDialog
        open={isBanningUser}
        onOpenChange={setIsBanningUser}
        targetName={banTargetMember?.name}
        banReasonInput={banReasonInput}
        setBanReasonInput={setBanReasonInput}
        banDeleteDays={banDeleteDays}
        setBanDeleteDays={setBanDeleteDays}
        onConfirm={handleConfirmBan}
        onCancel={() => {
          setIsBanningUser(false);
          setBanTargetMember(null);
        }}
        t={t}
      />
    </>
  );
}
