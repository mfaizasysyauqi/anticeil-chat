
import { messagesApi as messageApi } from '@/shared/api/chat/messages-api';
import type { ColonyChannel, Colony, ColonyMember, ColonyMessage, ColonyRole } from '@/core/types';
import { executeAtlasAgentCommand } from '@/shared/api/atlas-agent/atlas-agent-service';
import { getStoredAiConfig, getStoredAiEffort } from '@/shared/api/atlas-agent/ai-storage';
import type { AiSystemContext } from '@/shared/contracts/atlas-agent/index';

export function runAtlasAgentMention({
  trimmedContent,
  activeChannel,
  activeColony,
  allFriends,
  currentUser,
  members,
  saved,
  currentUserId,
  setMessagesMap,
}: {
  trimmedContent: string;
  activeChannel: ColonyChannel;
  activeColony: Colony | null | undefined;
  allFriends?: any[];
  currentUser: any;
  members: ColonyMember[];
  saved: ColonyMessage;
  currentUserId: string;
  setMessagesMap: React.Dispatch<React.SetStateAction<Record<string, ColonyMessage[]>>>;
}) {
  // ── Atlas AI Agent Mention Handling (@atlas) ──
  const isAtlasMentioned = /@atlas(-agent)?\b/i.test(trimmedContent);
  if (isAtlasMentioned && activeChannel) {
    setTimeout(async () => {
      try {
        const cleanPrompt = trimmedContent.replace(/@atlas(-agent)?\b/gi, '').trim() || trimmedContent;

        const aiContext: AiSystemContext = {
          colonies: activeColony ? [{ id: activeColony.id, name: activeColony.name }] : [],
          channels: activeChannel ? [{ id: activeChannel.id, name: activeChannel.name, colonyId: activeColony?.id }] : [],
          friends: (allFriends || []).map((f: any) => ({
            id: f.id,
            name: f.name || f.username || 'Pengguna',
            username: f.username,
          })),
          apps: (activeColony?.installedAntApps || []).map((a) => ({ id: a.id, name: a.name, description: a.description })),
          currentUser: currentUser ? {
            id: currentUser.id,
            name: currentUser.name,
            username: currentUser.username,
            email: currentUser.email,
          } : undefined,
          effort: getStoredAiEffort(),
        };

        const aiConfig = getStoredAiConfig();
        const result = await executeAtlasAgentCommand({
          messages: [
            {
              id: `user_prompt_${Date.now()}`,
              role: 'user',
              content: cleanPrompt,
              createdAt: new Date().toISOString(),
            },
          ],
          context: aiContext,
          config: aiConfig,
        });

        const hasFolderPlan = (result.toolCalls || []).some(
          (toolCall) => toolCall.function?.name === 'organize_folders',
        );
        const replyContent = `${
          result.replyText || 'Halo! Saya Atlas Agent, asisten pintar Anticeil. Ada yang bisa saya bantu?'
        }${
          hasFolderPlan
            ? '\n\nRencana folder perlu ditinjau dan diterapkan dari Atlas Command Center.'
            : ''
        }`;

        // Optional: execute any direct tool calls from local/groq parsing
        if (result.toolCalls && result.toolCalls.length > 0 && typeof window !== 'undefined') {
          for (const tc of result.toolCalls) {
            if (tc.function?.name === 'launch_application') {
              const appId = (tc as any).parsedArgs?.appId;
              if (appId === 'antapps-view' || appId === 'apps') {
                window.location.hash = '#apps';
                window.dispatchEvent(new CustomEvent('anticeil_navigate_view', { detail: 'apps' }));
              } else if (appId) {
                window.dispatchEvent(
                  new CustomEvent('anticeil_launch_activity', {
                    detail: {
                      appId,
                      channelId: activeChannel?.id,
                      mode: (tc as any).parsedArgs?.mode || 'channel',
                    },
                  }),
                );
              }
            }
          }
        }

        const botPayload: Partial<ColonyMessage> = {
          channelId: activeChannel.id,
          senderId: 'atlas_agent',
          senderName: 'Atlas Agent',
          senderEmail: 'atlas@bot.anticeil.com',
          senderAvatar: '/atlas-head.png',
          senderRole: 'bot' as ColonyRole,
          content: replyContent,
          replyTo: {
            id: saved.id,
            senderId: saved.senderId,
            senderName: saved.senderName,
            senderUsername:
              (saved as any).senderUsername?.replace(/^@/, '').trim() ||
              members.find((m) => m.id === saved.senderId)?.username?.replace(/^@/, '').trim() ||
              (saved.senderId === currentUserId ? (currentUser?.username || currentUser?.name) : null) ||
              null,
            senderAvatar:
              saved.senderAvatar ||
              (saved.senderId === currentUserId ? (currentUser?.imageUrl || (currentUser as any)?.avatarUrl) : null) ||
              members.find((m) => m.id === saved.senderId)?.avatar ||
              null,
            content: saved.content,
          },
        };

        const botMsg = await messageApi.sendMessage(activeChannel.id, botPayload);
        setMessagesMap((prev) => {
          const list = prev[activeChannel.id] || [];
          if (list.some((m) => m.id === botMsg.id)) return prev;
          return {
            ...prev,
            [activeChannel.id]: [...list, botMsg],
          };
        });
      } catch (agentErr) {
        console.error('Failed to execute Atlas Agent response:', agentErr);
      }
    }, 500);
  }
}
