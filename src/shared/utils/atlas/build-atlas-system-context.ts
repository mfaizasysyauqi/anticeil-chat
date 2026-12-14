import { NATIVE_APPS } from '@/shared/contracts/ant-apps/native-apps-registry';
import type { AiSystemContext, AtlasProject } from '@/shared/contracts/atlas-agent/index';

export function buildAtlasSystemContext({
  colonies,
  channels,
  members,
  friends,
  currentUser,
  projects,
  activeProjectId,
  activeSkills,
  enabledSkills,
  connectedApps,
  dmChannels,
  lists,
  memories,
}: {
  colonies: any[];
  channels: any[];
  members: any[];
  friends: any;
  currentUser?: any;
  projects: AtlasProject[];
  activeProjectId: string | null;
  activeSkills: string[];
  enabledSkills: string[];
  connectedApps: string[];
  dmChannels?: any[];
  lists?: Array<{ id: string; name: string; itemIds: string[] }>;
  memories?: Array<{ id: string; content: string; pinned?: boolean }>;
}): AiSystemContext {
  return {
    colonies: colonies.map((c) => ({ id: c.id, name: c.name })),
    channels: channels.map((ch) => ({
      id: ch.id,
      name: ch.name,
      colonyId: ch.colonyId,
      type: ch.type,
    })),
    friends: Array.isArray(friends)
      ? friends.map((f: any) => ({ id: f.id, name: f.name, username: f.username }))
      : Array.isArray(friends?.allFriends)
      ? friends.allFriends.map((f: any) => ({ id: f.id, name: f.name, username: f.username }))
      : members.map((m: any) => ({ id: m.id, name: m.name, username: m.username })),
    apps: NATIVE_APPS.map((a) => ({
      id: a.id,
      name: a.title || (a as any).name || a.id,
      description: a.description,
    })),
    currentUser: currentUser
      ? {
          id: currentUser.id,
          name: currentUser.name || currentUser.username,
          username: currentUser.username,
          email: currentUser.email,
        }
      : undefined,
    activeProject: projects.find((p) => p.id === activeProjectId) || null,
    activeSkills,
    enabledSkills,
    connectedApps,
    groupDms: (Array.isArray(dmChannels) ? dmChannels : [])
      .filter((dm) => Boolean(dm?.isGroupDm || String(dm?.id || '').startsWith('gdm-')))
      .map((dm) => ({
        id: String(dm.id),
        name: dm.name || 'Group DM',
        memberCount: Array.isArray(dm.dmUserIds) ? dm.dmUserIds.length : undefined,
      })),
    lists: (lists || []).map((list) => ({
      id: list.id,
      name: list.name,
      itemIds: list.itemIds,
    })),
    memories: (memories || []).map((memory) => ({
      id: memory.id,
      content: memory.content,
      pinned: memory.pinned,
    })),
  };
}
