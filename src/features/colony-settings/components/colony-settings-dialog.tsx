import React, { useState, useEffect } from 'react';
import { Trash2, Ban, LogOut } from 'lucide-react';
import { TwoPaneSettingsDialog, SettingsNavGroup } from '@/components/ui/two-pane-settings-dialog';
import { buildColonyNavGroups } from './colony-settings-nav';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogHeader,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { SettingsButton, SettingsField, SettingsInput } from '@/components/ui/settings-ui';
import { cn } from '@/lib/utils';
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
import {
  ProfileTab,
  ColonyTagsTab,
  AnalyticsTab,
  BoostTab,
  EmojisTab,
  StickersTab,
  SoundboardTab,
  MembersTab,
  RolesTab,
  InvitesTab,
  AccessTab,
  IntegrationsTab,
  AppDirectoryTab,
  SafetySetupTab,
  AuditLogTab,
  BansTab,
  CommunityOverviewTab,
  OnboardingTab,
  ServerInsightsTab,
  ServerTemplateTab,
  DeleteColonyTab,
  EnterpriseSsoTab,
} from './tabs';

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
              <div className="text-[10px] text-muted-foreground truncate">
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
        <div className="w-full space-y-6">
              {/* 1. PROFIL SERVER */}
              {serverSettingsSection === 'profile' && (
                <ProfileTab
                  activeColony={activeColony}
                  members={members}
                  serverTags={serverTags}
                  serverSettingsEditName={serverSettingsEditName}
                  setServerSettingsEditName={setServerSettingsEditName}
                  serverSettingsEditDesc={serverSettingsEditDesc}
                  setServerSettingsEditDesc={setServerSettingsEditDesc}
                  serverSettingsEditColor={serverSettingsEditColor}
                  setServerSettingsEditColor={setServerSettingsEditColor}
                  serverSettingsEditIconUrl={serverSettingsEditIconUrl}
                  setServerSettingsEditIconUrl={setServerSettingsEditIconUrl}
                  onUpdateColony={onUpdateColony}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 2. TAG SERVER */}
              {serverSettingsSection === 'colony-tag' && (
                <ColonyTagsTab
                  activeColony={activeColony}
                  serverTags={serverTags}
                  setServerTags={setServerTags}
                  onUpdateColony={onUpdateColony}
                  onNavigateSection={handleNavigateSection}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 3. ENGAGEMENT */}
              {serverSettingsSection === 'engagement' && (
                <AnalyticsTab
                  activeColony={activeColony}
                  serverStats={serverStats}
                  setServerStats={setServerStats}
                  channels={channels}
                  members={members}
                  onUpdateColony={onUpdateColony}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 4. BOOST PERKS */}
              {serverSettingsSection === 'boost' && (
                <BoostTab
                  activeColony={activeColony}
                  onUpdateColony={onUpdateColony}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 4b. ENTERPRISE & SSO */}
              {serverSettingsSection === 'enterprise-sso' && (
                <EnterpriseSsoTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  t={t}
                />
              )}

              {/* 5. EMOJI */}
              {serverSettingsSection === 'emoji' && (
                <EmojisTab
                  activeColony={activeColony}
                  serverEmojis={serverEmojis}
                  setServerEmojis={setServerEmojis}
                  onUpdateColony={onUpdateColony}
                  t={t}
                />
              )}

              {/* 6. STICKERS */}
              {serverSettingsSection === 'stickers' && (
                <StickersTab
                  activeColony={activeColony}
                  onUpdateColony={onUpdateColony}
                  onNavigateSection={handleNavigateSection}
                  t={t}
                />
              )}

              {/* 7. SOUNDBOARD */}
              {serverSettingsSection === 'soundboard' && (
                <SoundboardTab
                  activeColony={activeColony}
                  onUpdateColony={onUpdateColony}
                  t={t}
                />
              )}

              {/* 6. ANGGOTA (MEMBERS) */}
              {serverSettingsSection === 'members' && (
                <MembersTab
                  activeColony={activeColony}
                  currentUser={currentUser}
                  members={members}
                  onUpdateMembers={onUpdateMembers}
                  onInitiateBan={(m) => {
                    setBanTargetMember(m);
                    setBanReasonInput('Melanggar aturan komunitas colony');
                    setIsBanningUser(true);
                  }}
                  t={t}
                />
              )}

              {/* 7. PERAN (ROLES) */}
              {serverSettingsSection === 'roles' && (
                <RolesTab
                  activeColony={activeColony}
                  serverRoles={serverRoles}
                  setServerRoles={setServerRoles}
                  members={members}
                  onUpdateMembers={onUpdateMembers}
                  onNavigateSection={handleNavigateSection}
                  t={t}
                />
              )}

              {/* 8. UNDANGAN (INVITES) */}
              {serverSettingsSection === 'invites' && (
                <InvitesTab
                  activeColony={activeColony}
                  serverInvites={serverInvites}
                  setServerInvites={setServerInvites}
                  t={t}
                />
              )}

              {/* 8b. AKSES (ACCESS) */}
              {serverSettingsSection === 'access' && (
                <AccessTab
                  activeColony={activeColony}
                  onUpdateColony={onUpdateColony}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 9. INTEGRASI */}
              {serverSettingsSection === 'integrations' && (
                <IntegrationsTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  onNavigateSection={handleNavigateSection}
                  onClose={onClose}
                  onOpenWebhooks={onOpenWebhooks}
                  t={t}
                />
              )}

              {/* 9b. APP DIRECTORY */}
              {serverSettingsSection === 'app-directory' && (
                <AppDirectoryTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  onNavigateSection={handleNavigateSection}
                  onNavigateToApps={onNavigateToApps}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 9c. SAFETY SETUP */}
              {serverSettingsSection === 'safety-setup' && (
                <SafetySetupTab
                  activeColony={activeColony}
                  onUpdateColony={onUpdateColony}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 10. LOG AUDIT */}
              {serverSettingsSection === 'audit-log' && (
                <AuditLogTab
                  activeColony={activeColony}
                  members={members}
                  serverAuditLogs={serverAuditLogs}
                  setServerAuditLogs={setServerAuditLogs}
                  t={t}
                />
              )}

              {/* 11. BAN */}
              {serverSettingsSection === 'bans' && (
                <BansTab
                  activeColony={activeColony}
                  members={members}
                  serverBans={serverBans}
                  setServerBans={setServerBans}
                  onUpdateMembers={onUpdateMembers}
                  onNavigateSection={handleNavigateSection}
                  t={t}
                />
              )}

              {/* 12. COMMUNITY OVERVIEW */}
              {serverSettingsSection === 'community-overview' && (
                <CommunityOverviewTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  onNavigateSection={handleNavigateSection}
                  onClose={onClose}
                  t={t}
                />
              )}

              {/* 13. ONBOARDING */}
              {serverSettingsSection === 'onboarding' && (
                <OnboardingTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  t={t}
                />
              )}

              {/* 14. SERVER INSIGHTS */}
              {serverSettingsSection === 'server-insights' && (
                <ServerInsightsTab
                  activeColony={activeColony}
                  channels={channels}
                  t={t}
                />
              )}

              {/* 15. SERVER TEMPLATE */}
              {serverSettingsSection === 'server-template' && (
                <ServerTemplateTab
                  activeColony={activeColony}
                  channels={channels}
                  onUpdateColony={onUpdateColony}
                  t={t}
                />
              )}

              {/* 16. DELETE SERVER */}
              {isOwnerOrAdmin && (serverSettingsSection === 'delete-server' || serverSettingsSection === 'delete') && (
                <DeleteColonyTab
                  activeColony={activeColony}
                  onDeleteHub={onDeleteHub}
                  onClose={onClose}
                  onNavigateSection={handleNavigateSection}
                  t={t}
                />
              )}
            </div>
      </TwoPaneSettingsDialog>

      {/* DIALOG: BAN MEMBER SUB-MODAL */}
      <Dialog open={isBanningUser} onOpenChange={setIsBanningUser}>
        <DialogContent size="md">
          <DialogHeader>
            <DialogTitle className="text-destructive flex items-center gap-2">
              <Ban className="w-5 h-5" />
              {t('Blokir Anggota dari Colony')}
            </DialogTitle>
            <DialogDescription>
              {t(
                'Apakah Anda yakin ingin memblokir {{name}}? Pengguna ini akan dikeluarkan dan tidak dapat bergabung kembali menggunakan link undangan.',
                { name: banTargetMember?.name },
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="py-3 space-y-3">
            <SettingsField label={t('Alasan Pemblokiran')}>
              <SettingsInput
                value={banReasonInput}
                onChange={(e) => setBanReasonInput(e.target.value)}
                placeholder={t('cth: Melanggar aturan komunitas / spam...')}
              />
            </SettingsField>
            <SettingsField label={t('Hapus Riwayat Pesan')}>
              <select
                value={banDeleteDays}
                onChange={(e) => setBanDeleteDays(e.target.value)}
                className="w-full h-9 rounded-md border border-border bg-background px-3 text-xs text-foreground"
              >
                <option value="0">{t('Jangan hapus pesan')}</option>
                <option value="1">{t('24 jam terakhir')}</option>
                <option value="7">{t('7 hari terakhir')}</option>
              </select>
            </SettingsField>
          </div>

          <DialogFooter>
            <SettingsButton
              variant="outline"
              size="sm"
              onClick={() => {
                setIsBanningUser(false);
                setBanTargetMember(null);
              }}
            >
              {t('Batal')}
            </SettingsButton>
            <SettingsButton
              variant="destructive"
              size="sm"
              onClick={async () => {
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
              }}
            >
              {t('Blokir & Keluarkan')}
            </SettingsButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
