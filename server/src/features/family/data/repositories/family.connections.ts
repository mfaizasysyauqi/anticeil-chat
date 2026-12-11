import { deleteOrCancelFamilyLink, listFamilyLinksForUser, saveFamilyLinkRecord } from './family.links';
import { ensureFamilyProfile, pushFamilyNotification } from './family.profile';
import { syncGuardianSafeguardsToTeenSettings } from './family.safeguards';
import { DEFAULT_SAFEGUARDS, DEFAULT_SCREEN_TIME, DEFAULT_SPENDING_CAP, FamilyLinkRecord, FamilySafeguardsConfig, FamilyScreenTimeConfig, FamilySpendingCapConfig, normalizeSafeguards, normalizeScreenTime, normalizeSpendingCap } from '../../domain/entities/family.types';
import { resolveUserByIdentifier, resolveUserSummaryById } from './family.utils';

export async function initiateFamilyConnection(opts: {
  callerId: string;
  username?: string;
  inviteCode?: string;
  role: 'teen' | 'guardian';
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string; link?: FamilyLinkRecord; autoAccepted?: boolean }> {
  const { callerId, username, inviteCode, role, io } = opts;
  await ensureFamilyProfile(callerId);

  const target = await resolveUserByIdentifier({ username, inviteCode });
  if (!target) {
    return {
      ok: false,
      status: 404,
      error: inviteCode
        ? 'Kode pairing Family Center tidak ditemukan. Pastikan kode benar.'
        : 'Pengguna tidak ditemukan. Periksa kembali @username atau email Anticeil mereka.',
    };
  }

  if (target.id === callerId) {
    return { ok: false, status: 400, error: 'Anda tidak dapat menghubungkan akun Anda sendiri.' };
  }

  const guardianId = role === 'guardian' ? target.id : callerId;
  const teenId = role === 'guardian' ? callerId : target.id;

  const guardianLinks = (await listFamilyLinksForUser(guardianId)).filter(
    (l) => l.guardianId === guardianId && l.status === 'active',
  );
  if (guardianLinks.length >= 8) {
    return {
      ok: false,
      status: 400,
      error: 'Wali sudah mencapai batas maksimal 8 remaja terhubung.',
    };
  }

  const existingLinks = await listFamilyLinksForUser(callerId);
  const duplicate = existingLinks.find(
    (l) => l.guardianId === guardianId && l.teenId === teenId,
  );
  if (duplicate) {
    if (duplicate.status === 'active') {
      return { ok: false, status: 409, error: 'Akun keluarga ini sudah terhubung.' };
    }
    if (duplicate.status === 'pending' && duplicate.initiatedBy !== callerId) {
      // Mutual intent: if the other user already requested this exact pair, auto-accept!
      const accepted: FamilyLinkRecord = {
        ...duplicate,
        status: 'active',
        pairedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveFamilyLinkRecord(accepted);
      const callerInfo = await resolveUserSummaryById(callerId);
      await pushFamilyNotification(io, {
        userId: target.id,
        actorId: callerId,
        actorName: callerInfo.name,
        actorAvatar: callerInfo.avatarUrl,
        type: 'family_connection_accepted',
        title: 'Koneksi Family Center Aktif',
        summary: `${callerInfo.name} dan Anda kini terhubung di Family Center.`,
      });
      await pushFamilyNotification(io, {
        userId: callerId,
        actorId: target.id,
        actorName: target.name,
        actorAvatar: target.avatarUrl,
        type: 'family_connection_accepted',
        title: 'Koneksi Family Center Aktif',
        summary: `Anda dan ${target.name} kini terhubung di Family Center.`,
      });
      return { ok: true, link: accepted, autoAccepted: true };
    }
    return { ok: false, status: 409, error: 'Permintaan koneksi sudah dikirim dan sedang menunggu persetujuan.' };
  }

  await ensureFamilyProfile(target.id);
  const nowIso = new Date().toISOString();
  const link: FamilyLinkRecord = {
    id: `fam_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    guardianId,
    teenId,
    initiatedBy: callerId,
    status: 'pending',
    screenTime: { ...DEFAULT_SCREEN_TIME },
    spendingCap: { ...DEFAULT_SPENDING_CAP },
    safeguards: { ...DEFAULT_SAFEGUARDS },
    pairedAt: null,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  await saveFamilyLinkRecord(link);

  const callerInfo = await resolveUserSummaryById(callerId);
  await pushFamilyNotification(io, {
    userId: target.id,
    actorId: callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_request',
    title: 'Permintaan Family Center Baru',
    summary:
      role === 'teen'
        ? `${callerInfo.name} mengundang Anda untuk terhubung sebagai Remaja di Family Center.`
        : `${callerInfo.name} mengundang Anda menjadi Wali Family Center mereka.`,
  });

  return { ok: true, link, autoAccepted: false };
}

export async function respondToFamilyRequest(opts: {
  callerId: string;
  linkId: string;
  action: 'accept' | 'decline' | 'cancel';
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string }> {
  const { callerId, linkId, action, io } = opts;
  const links = await listFamilyLinksForUser(callerId);
  const link = links.find((l) => l.id === linkId);
  if (!link) {
    return { ok: false, status: 404, error: 'Permintaan koneksi tidak ditemukan.' };
  }

  const otherId = link.guardianId === callerId ? link.teenId : link.guardianId;
  const callerInfo = await resolveUserSummaryById(callerId);

  if (action === 'cancel') {
    if (link.initiatedBy !== callerId) {
      return { ok: false, status: 403, error: 'Hanya pengirim yang dapat membatalkan permintaan.' };
    }
    await deleteOrCancelFamilyLink(linkId, callerId);
    io?.to?.(otherId).emit('FAMILY_CENTER_UPDATED', { userId: otherId, reason: 'cancelled' });
    return { ok: true };
  }

  if (link.status !== 'pending' || link.initiatedBy === callerId) {
    return { ok: false, status: 400, error: 'Permintaan tidak valid atau menunggu pihak lain.' };
  }

  if (action === 'decline') {
    const declined: FamilyLinkRecord = {
      ...link,
      status: 'declined',
      updatedAt: new Date().toISOString(),
    };
    await saveFamilyLinkRecord(declined);
    await pushFamilyNotification(io, {
      userId: otherId,
      actorId: callerId,
      actorName: callerInfo.name,
      actorAvatar: callerInfo.avatarUrl,
      type: 'family_connection_declined',
      title: 'Permintaan Family Center Ditolak',
      summary: `${callerInfo.name} menolak permintaan koneksi Family Center.`,
    });
    return { ok: true };
  }

  // Accept
  const activeGuardianTeens = (await listFamilyLinksForUser(link.guardianId)).filter(
    (l) => l.guardianId === link.guardianId && l.status === 'active',
  );
  if (activeGuardianTeens.length >= 8) {
    return { ok: false, status: 400, error: 'Batas maksimal 8 remaja aktif untuk wali ini sudah penuh.' };
  }

  const active: FamilyLinkRecord = {
    ...link,
    status: 'active',
    pairedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await saveFamilyLinkRecord(active);
  await syncGuardianSafeguardsToTeenSettings(link.teenId);
  await pushFamilyNotification(io, {
    userId: otherId,
    actorId: callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_accepted',
    title: 'Family Center Terhubung',
    summary: `${callerInfo.name} menyetujui koneksi Family Center.`,
  });
  return { ok: true };
}

export async function removeFamilyConnection(opts: {
  callerId: string;
  connectionId: string;
  io?: any;
}): Promise<{ ok: boolean; error?: string }> {
  const removed = await deleteOrCancelFamilyLink(opts.connectionId, opts.callerId);
  if (!removed) {
    return { ok: false, error: 'Koneksi tidak ditemukan.' };
  }
  const otherId = removed.guardianId === opts.callerId ? removed.teenId : removed.guardianId;
  const callerInfo = await resolveUserSummaryById(opts.callerId);
  await syncGuardianSafeguardsToTeenSettings(removed.teenId);
  await pushFamilyNotification(opts.io, {
    userId: otherId,
    actorId: opts.callerId,
    actorName: callerInfo.name,
    actorAvatar: callerInfo.avatarUrl,
    type: 'family_connection_removed',
    title: 'Koneksi Family Center Diputus',
    summary: `${callerInfo.name} memutuskan koneksi Family Center.`,
  });
  return { ok: true };
}

export async function updateTeenControlsByGuardian(opts: {
  guardianId: string;
  teenId: string;
  screenTime?: Partial<FamilyScreenTimeConfig>;
  spendingCap?: Partial<FamilySpendingCapConfig>;
  safeguards?: Partial<FamilySafeguardsConfig>;
  io?: any;
}): Promise<{ ok: boolean; status?: number; error?: string; link?: FamilyLinkRecord }> {
  const links = await listFamilyLinksForUser(opts.guardianId);
  const link = links.find(
    (l) => l.status === 'active' && l.guardianId === opts.guardianId && l.teenId === opts.teenId,
  );
  if (!link) {
    return {
      ok: false,
      status: 403,
      error: 'Anda tidak memiliki akses wali aktif untuk remaja ini.',
    };
  }

  const next: FamilyLinkRecord = {
    ...link,
    screenTime: opts.screenTime ? normalizeScreenTime({ ...link.screenTime, ...opts.screenTime }) : link.screenTime,
    spendingCap: opts.spendingCap ? normalizeSpendingCap({ ...link.spendingCap, ...opts.spendingCap }) : link.spendingCap,
    safeguards: opts.safeguards ? normalizeSafeguards({ ...link.safeguards, ...opts.safeguards }) : link.safeguards,
    updatedAt: new Date().toISOString(),
  };

  await saveFamilyLinkRecord(next);
  await syncGuardianSafeguardsToTeenSettings(opts.teenId);

  const guardianInfo = await resolveUserSummaryById(opts.guardianId);
  await pushFamilyNotification(opts.io, {
    userId: opts.teenId,
    actorId: opts.guardianId,
    actorName: guardianInfo.name,
    actorAvatar: guardianInfo.avatarUrl,
    type: 'family_controls_updated',
    title: 'Pengaturan Family Center Diperbarui',
    summary: `${guardianInfo.name} memperbarui pengaturan Waktu Layar, Batas Belanja, atau Pengamanan Akun Anda.`,
  });
  opts.io?.to?.(opts.guardianId).emit('FAMILY_CENTER_UPDATED', { userId: opts.guardianId, reason: 'controls_updated' });

  return { ok: true, link: next };
}
