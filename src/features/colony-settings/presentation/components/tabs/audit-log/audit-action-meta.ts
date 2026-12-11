import type { AuditActionDescriptor } from '@/features/colony-settings/presentation/components/tabs/audit-log/audit-log-types';

const AUDIT_ACTION_META: Record<string, AuditActionDescriptor> = {
  HUB_CREATED: { verb: 'membuat colony', category: 'server', kind: 'server_update' },
  HUB_UPDATED: { verb: 'memperbarui pengaturan colony', category: 'server', kind: 'server_update' },
  SERVER_BOOST: { verb: 'memberikan Colony Boost ke', category: 'server', kind: 'server_boost' },
  ONBOARDING_UPDATED: { verb: 'memperbarui orientasi anggota pada', category: 'server', kind: 'server_update' },
  SAFETY_SETTINGS_UPDATED: { verb: 'memperbarui keamanan & moderasi pada', category: 'moderation', kind: 'automod_block' },
  SERVER_TAG_UPDATED: { verb: 'memperbarui tag colony', category: 'server', kind: 'server_update' },
  ACCESS_SETTINGS_UPDATED: { verb: 'mengubah akses & visibilitas colony', category: 'server', kind: 'server_update' },
  TEMPLATE_SYNC: { verb: 'menyinkronkan template colony', category: 'server', kind: 'server_update' },
  TEMPLATE_DELETE: { verb: 'menghapus template colony', category: 'server', kind: 'server_update' },
  CHANNEL_CREATED: { verb: 'membuat saluran', category: 'channels', kind: 'channel_create' },
  CHANNEL_UPDATED: { verb: 'memperbarui saluran', category: 'channels', kind: 'channel_update' },
  CHANNEL_DELETED: { verb: 'menghapus saluran', category: 'channels', kind: 'channel_delete' },
  CHANNEL_PERMISSION_UPDATE: { verb: 'mengubah izin saluran', category: 'roles', kind: 'role_update' },
  CHANNEL_PERMISSION_DELETE: { verb: 'menghapus aturan izin saluran', category: 'roles', kind: 'role_delete' },
  MESSAGE_PINNED: { verb: 'menyematkan pesan di', category: 'channels', kind: 'message_pin' },
  MESSAGE_UNPINNED: { verb: 'melepas sematan pesan di', category: 'channels', kind: 'message_pin' },
  ROLE_CREATED: { verb: 'membuat peran baru', category: 'roles', kind: 'role_create' },
  ROLE_UPDATED: { verb: 'memperbarui peran', category: 'roles', kind: 'role_update' },
  ROLE_DELETED: { verb: 'menghapus peran', category: 'roles', kind: 'role_delete' },
  MEMBER_ROLE_CHANGE: { verb: 'mengubah peran anggota', category: 'roles', kind: 'member_role' },
  MEMBER_KICK: { verb: 'mengeluarkan anggota', category: 'moderation', kind: 'member_kick' },
  MEMBER_BAN: { verb: 'memblokir anggota', category: 'moderation', kind: 'member_ban' },
  MEMBER_UNBAN: { verb: 'membuka blokir anggota', category: 'moderation', kind: 'member_unban' },
  MEMBER_TIMEOUT: { verb: 'memberikan timeout sementara pada', category: 'moderation', kind: 'member_kick' },
  MEMBER_TIMEOUT_REMOVED: { verb: 'mencabut timeout untuk', category: 'moderation', kind: 'member_unban' },
  MEMBER_PRUNE: { verb: 'membersihkan anggota tidak aktif', category: 'moderation', kind: 'member_kick' },
  MEMBER_NICKNAME_UPDATE: { verb: 'mengubah nama panggilan', category: 'moderation', kind: 'member_role' },
  MEMBER_WARN: { verb: 'memberikan peringatan kepada', category: 'moderation', kind: 'automod_block' },
  MODERATOR_WARN: { verb: 'memberikan peringatan moderator kepada', category: 'moderation', kind: 'automod_block' },
  MESSAGE_DELETED: { verb: 'menghapus pesan dari', category: 'moderation', kind: 'role_delete' },
  MESSAGE_REPORTED: { verb: 'melaporkan pesan', category: 'moderation', kind: 'automod_block' },
  REPORT_RESOLVED: { verb: 'menindaklanjuti laporan untuk', category: 'moderation', kind: 'member_unban' },
  RAID_ALERT: { verb: 'mendeteksi lonjakan join (Anti-Raid) pada', category: 'moderation', kind: 'automod_block' },
  INVITES_PAUSED: { verb: 'menjeda undangan pada', category: 'moderation', kind: 'invite_revoke' },
  INVITES_RESUMED: { verb: 'mengaktifkan kembali undangan pada', category: 'moderation', kind: 'invite_create' },
  SSO_JIT_JOIN: { verb: 'bergabung otomatis via SSO pada', category: 'server', kind: 'member_join' },
  MEMBER_JOIN_INVITE: { verb: 'bergabung melalui kode undangan', category: 'invites', kind: 'member_join' },
  MEMBER_ONBOARDED: { verb: 'menyelesaikan orientasi di', category: 'server', kind: 'member_join' },
  AUTOMOD_BLOCK: { verb: 'memblokir pesan (AutoMod) dari', category: 'moderation', kind: 'automod_block' },
  INVITE_CREATE: { verb: 'membuat tautan undangan', category: 'invites', kind: 'invite_create' },
  INVITE_REVOKE: { verb: 'mencabut tautan undangan', category: 'invites', kind: 'invite_revoke' },
  INVITE_PRIMARY_REGENERATED: { verb: 'mengatur ulang tautan undangan utama', category: 'invites', kind: 'invite_create' },
  EMOJI_CREATED: { verb: 'menambahkan emoji kustom', category: 'expressions', kind: 'emoji_create' },
  EMOJI_UPDATED: { verb: 'memperbarui emoji kustom', category: 'expressions', kind: 'emoji_create' },
  EMOJI_DELETED: { verb: 'menghapus emoji kustom', category: 'expressions', kind: 'emoji_delete' },
  STICKER_CREATED: { verb: 'menambahkan stiker kustom', category: 'expressions', kind: 'sticker_create' },
  STICKER_UPDATED: { verb: 'memperbarui stiker kustom', category: 'expressions', kind: 'sticker_create' },
  STICKER_DELETED: { verb: 'menghapus stiker kustom', category: 'expressions', kind: 'sticker_delete' },
  SOUND_CREATED: { verb: 'menambahkan efek suara', category: 'expressions', kind: 'sound_create' },
  SOUND_UPDATED: { verb: 'memperbarui efek suara', category: 'expressions', kind: 'sound_create' },
  SOUND_DELETED: { verb: 'menghapus efek suara', category: 'expressions', kind: 'sound_delete' },
  WEBHOOK_CREATED: { verb: 'membuat webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_UPDATED: { verb: 'memperbarui webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_REGENERATED: { verb: 'mengatur ulang token webhook', category: 'webhooks', kind: 'webhook_event' },
  WEBHOOK_DELETED: { verb: 'menghapus webhook', category: 'webhooks', kind: 'webhook_event' },
  APP_INSTALLED: { verb: 'memasang aplikasi', category: 'apps', kind: 'app_event' },
  APP_UNINSTALLED: { verb: 'menghapus aplikasi', category: 'apps', kind: 'app_event' },
  APP_PERMISSIONS_UPDATED: { verb: 'memperbarui izin aplikasi', category: 'apps', kind: 'app_event' },
  APPLICATION_APPROVED: { verb: 'menyetujui permohonan bergabung', category: 'moderation', kind: 'member_join' },
  APPLICATION_REJECTED: { verb: 'menolak permohonan bergabung', category: 'moderation', kind: 'member_kick' },
  CREATOR_INTEGRATION_CONNECTED: { verb: 'menghubungkan integrasi kreator', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_SYNCED: { verb: 'menyinkronkan integrasi kreator', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_LIVE_TEST: { verb: 'mengirim siaran uji integrasi', category: 'apps', kind: 'integration_event' },
  CREATOR_INTEGRATION_DISCONNECTED: { verb: 'memutuskan integrasi kreator', category: 'apps', kind: 'integration_event' },
};

export function resolveActionDescriptor(action: string): AuditActionDescriptor {
  const key = (action || '').toUpperCase().trim();
  if (AUDIT_ACTION_META[key]) return AUDIT_ACTION_META[key];
  if (key.includes('WEBHOOK')) return { verb: 'mengelola webhook', category: 'webhooks', kind: 'webhook_event' };
  if (key.includes('INTEGRATION')) return { verb: 'mengelola integrasi', category: 'apps', kind: 'integration_event' };
  if (key.includes('APP')) return { verb: 'mengelola aplikasi', category: 'apps', kind: 'app_event' };
  if (key.includes('ROLE')) return { verb: 'mengelola peran', category: 'roles', kind: 'role_update' };
  if (key.includes('CHANNEL')) return { verb: 'mengelola saluran', category: 'channels', kind: 'channel_update' };
  if (key.includes('BAN')) return { verb: 'tindakan pemblokiran', category: 'moderation', kind: 'member_ban' };
  if (key.includes('INVITE')) return { verb: 'mengelola undangan', category: 'invites', kind: 'invite_create' };
  return {
    verb: key ? key.toLowerCase().replace(/_/g, ' ') : 'melakukan tindakan pada',
    category: 'server',
    kind: 'server_update',
  };
}
