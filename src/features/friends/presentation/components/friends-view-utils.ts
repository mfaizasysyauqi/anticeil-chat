import { toast } from 'sonner';
import type { FriendMember } from '@/features/friends/domain/entities/index';

export async function clearFriendChat({
  member,
  currentUser,
  t,
}: {
  member: FriendMember;
  currentUser: any;
  t: (key: string, params?: Record<string, any>) => string;
}) {
  const uid = currentUser?.id;
  const dmId = uid ? `dm-${[String(uid), String(member.id)].sort().join('-')}` : `dm-${member.id}`;
  try {
    const { api } = await import('@/core/network/api');
    await api.delete(`/v1/colony/channels/${encodeURIComponent(dmId)}/history?peerId=${encodeURIComponent(member.id)}`);
  } catch {}
  try {
    const raw = localStorage.getItem('anticeil_colony_messages_v3');
    if (raw) {
      const map = JSON.parse(raw);
      delete map[`dm-${member.id}`];
      delete map[dmId];
      localStorage.setItem('anticeil_colony_messages_v3', JSON.stringify(map));
    }
    window.dispatchEvent(new CustomEvent('anticeil_messages_cleared', { detail: { channelIds: [`dm-${member.id}`, dmId] } }));
  } catch {}
  toast.success(t('Riwayat chat dengan {{name}} dibersihkan.', { name: member.name }));
}
