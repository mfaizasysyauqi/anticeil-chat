import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  Settings2,
  Trash2,
  Menu,
  CheckCircle2,
  AlertCircle,
  Play,
  ArrowRight,
  Loader2,
  Share2,
  MessageCircle,
  Plus,
  Paperclip,
  X,
  ChevronDown,
  Check,
  Zap,
  Folder,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyIconBadge } from '@/components/ui/empty';
import { CommunityAvatar } from '@/chat/chat-avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { LAYOUT_PAGE_SPACING } from '@/lib/layout-constants';
import { ANTICEIL_APPS } from '@/features/voice/data/voice-activities';
import type {
  AiMessage,
  AiSession,
  AiToolCall,
  AiSystemContext,
  AiArtifact,
  LaunchAppArgs,
  SendDirectMessageArgs,
  SendColonyChannelMessageArgs,
} from '../types';
import {
  getStoredAiConfig,
  saveStoredSessions,
  getStoredSessions,
  saveStoredAiConfig,
  getAvailableModelsForConfig,
  getProviderMeta,
  DEFAULT_AI_MODEL,
} from '../services/ai-storage';
import { useTranslation } from '@/core/i18n';
import { executeAtlasAgentCommand } from '../services/atlas-agent-service';
import { api } from '@/lib/api';
import {
  connectGitHubWithOAuth,
  disconnectGitHubOAuth,
  getActiveUserId,
  getGitHubConnectorStatus,
} from '@/lib/github-oauth';
import { AiSettingsDialog } from './ai-settings-dialog';
import { AiCreditsDialog } from './ai-credits-dialog';
import {
  AtlasPromptPlusMenu,
  AtlasAddonsDialogs,
  type AtlasProject,
} from './atlas-prompt-addons';
import {
  getAiCreditsStatus,
  setCachedDewBalance,
  setCachedSeasonalDew,
  syncAiCreditsFromServer,
  consumeAiCredit,
  openUpgradeSubscription,
  type AiCreditsStatus,
} from '../services/ai-credits-service';
import { hasProAiModelAccess, isProAiModelId } from '@/features/billing/lib/plan-entitlements';
import { AtlasAgentHeader } from './atlas-agent-header';
import { AiMarkdown } from './ai-markdown';
import { ArtifactViewer } from './artifact-viewer';
import { AiPromptCard, AI_COMMAND_PROMPTS } from './ai-prompt-card';
import { parseArtifactsFromMessage } from '../utils/artifact-parser';
import { useOptionalAtlasAgentContext } from '../context/atlas-agent-context';
import { useResponsive } from '@/core/hooks/use-responsive';

export interface AtlasAgentViewProps {
  sessions?: AiSession[];
  activeSessionId?: string | null;
  onCreateNewSession?: (title?: string) => Promise<AiSession> | AiSession;
  onUpdateSessionMessages?: (sessionId: string, messages: AiMessage[]) => void;
  onClearSessionMessages?: (sessionId: string) => void;
  onDeleteSession?: (sessionId: string) => void;
  onRenameSession?: (sessionId: string, newTitle: string) => void | Promise<void>;
  onTogglePinSession?: (sessionId: string) => void | Promise<void>;
  colonies: any[];
  channels: any[];
  members: any[];
  friends: any;
  currentUser?: any;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  onLaunchActivity?: (appId: string, fromChat?: boolean, channelId?: string, colonyId?: string) => void;
  onLaunchStandalone?: (appId: string) => void;
  onOpenApps?: () => void;
  onSendMessageToChannel?: (channelId: string, content: string) => Promise<any> | any;
  onSendDirectMessage?: (recipientIdOrName: string, content: string) => Promise<any> | any;
  onNavigateToChannel?: (colonyId: string, channelId: string) => void;
  onNavigateToDM?: (memberId: string) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function AtlasAgentView(props: AtlasAgentViewProps) {
  const { t } = useTranslation();
  const contextValue = useOptionalAtlasAgentContext();

  const sessions = props.sessions || contextValue?.sessions || [];
  const activeSessionId = props.activeSessionId ?? contextValue?.activeSessionId ?? null;
  const onCreateNewSession = props.onCreateNewSession || contextValue?.handleCreateNewSession;
  const onUpdateSessionMessages = props.onUpdateSessionMessages || contextValue?.handleUpdateSessionMessages || (() => {});
  const onClearSessionMessages = props.onClearSessionMessages || contextValue?.handleClearSessionMessages || (() => {});
  const onDeleteSession = props.onDeleteSession || contextValue?.handleDeleteSession || (() => {});
  const onRenameSession = props.onRenameSession || contextValue?.handleRenameSession || (() => {});
  const onTogglePinSession = props.onTogglePinSession || contextValue?.handleTogglePinSession || (() => {});

  const {
    colonies,
    channels,
    members,
    friends,
    currentUser,
    onOpenSidebar,
    horizontalPadding = LAYOUT_PAGE_SPACING.HORIZONTAL,
    onLaunchActivity,
    onOpenApps,
    onSendMessageToChannel,
    onSendDirectMessage,
    onNavigateToChannel,
    onNavigateToDM,
    requireAuth,
  } = props;
  const [inputPrompt, setInputPrompt] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const { isMobile } = useResponsive();

  // Desktop resizable width for Artifact Panel (default null = exactly 50% / 50% ratio with chat)
  const [artifactWidth, setArtifactWidth] = useState<number | null>(() => {
    try {
      localStorage.removeItem('anticeil_ai_artifact_width'); // Clean up legacy fixed width
      const saved = localStorage.getItem('anticeil_ai_custom_artifact_width');
      if (saved) {
        const val = parseInt(saved, 10);
        if (!isNaN(val) && val >= 320 && val <= 1600) return val;
      }
    } catch {}
    return null; // Default: exactly 50% / 50%
  });
  const [isResizingArtifact, setIsResizingArtifact] = useState(false);

  const handleArtifactResizeStart = (e: React.MouseEvent) => {
    e.preventDefault();
    if (artifactWidth === null && workspaceRef.current) {
      const currentArtifactPx = Math.round(workspaceRef.current.getBoundingClientRect().width * 0.5);
      setArtifactWidth(currentArtifactPx);
    }
    setIsResizingArtifact(true);
  };

  const handleArtifactResizeReset = () => {
    setArtifactWidth(null);
    try {
      localStorage.removeItem('anticeil_ai_custom_artifact_width');
      localStorage.removeItem('anticeil_ai_artifact_width');
    } catch {}
  };

  useEffect(() => {
    if (!isResizingArtifact) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (!workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const minWidth = 320;
      const maxWidth = Math.max(rect.width - 340, minWidth);
      const newWidth = Math.min(Math.max(rect.right - e.clientX, minWidth), maxWidth);
      setArtifactWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizingArtifact(false);
      setArtifactWidth((current) => {
        if (current !== null) {
          try {
            localStorage.setItem('anticeil_ai_custom_artifact_width', String(current));
          } catch {}
        }
        return current;
      });
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingArtifact]);

  useEffect(() => {
    const handleWindowResize = () => {
      if (!workspaceRef.current) return;
      const rect = workspaceRef.current.getBoundingClientRect();
      const maxAllowed = Math.max(rect.width - 340, 320);
      setArtifactWidth((prev) => (prev !== null ? Math.min(prev, maxAllowed) : null));
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  // Auto-resize prompt textarea: strictly 1-line when empty/hint text, multi-line up to 7 lines (156px) for actual text with vertical scrollbar beyond 7 lines
  useEffect(() => {
    const adjustTextareaHeight = () => {
      const textarea = textareaRef.current;
      if (!textarea) return;

      if (!inputPrompt) {
        textarea.style.height = '36px';
        textarea.style.overflowY = 'hidden';
        return;
      }

      // Reset height to auto first to accurately measure scrollHeight
      textarea.style.height = 'auto';
      const scrollHeight = textarea.scrollHeight;

      // 7 lines at 20px (leading-5) + 16px (py-2) = 156px
      if (scrollHeight > 156) {
        textarea.style.height = '156px';
        textarea.style.overflowY = 'auto';
      } else {
        textarea.style.height = `${Math.max(36, scrollHeight)}px`;
        textarea.style.overflowY = 'hidden';
      }
    };

    adjustTextareaHeight();
    window.addEventListener('resize', adjustTextareaHeight);
    return () => window.removeEventListener('resize', adjustTextareaHeight);
  }, [inputPrompt]);

  const activeSession = sessions.find((s) => s.id === activeSessionId) || sessions[0];
  const messages = activeSession?.messages || [];

  // Find latest artifact in current session for quick header toggle
  const latestArtifact = React.useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (msg.artifacts && msg.artifacts.length > 0) {
        return msg.artifacts[msg.artifacts.length - 1];
      }
      const { artifacts } = parseArtifactsFromMessage(msg.content);
      if (artifacts.length > 0) {
        return artifacts[artifacts.length - 1];
      }
    }
    return null;
  }, [messages]);

  const [activeArtifact, setActiveArtifact] = useState<AiArtifact | null>(null);

  useEffect(() => {
    if (latestArtifact) {
      setActiveArtifact(latestArtifact);
    }
  }, [activeSessionId, latestArtifact]);

  const [aiConfig, setAiConfig] = useState(() => getStoredAiConfig());
  const availableModels = useMemo(() => getAvailableModelsForConfig(aiConfig), [aiConfig]);
  const activeProviderMeta = getProviderMeta(aiConfig.provider);
  const [selectedModel, setSelectedModel] = useState<string>(() => aiConfig.model || DEFAULT_AI_MODEL);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [localProjects, setLocalProjects] = useState<AtlasProject[]>(() => {
    try {
      const raw = localStorage.getItem('anticeil_atlas_projects');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [localActiveProjectId, setLocalActiveProjectId] = useState<string | null>(null);
  const projects = contextValue?.projects ?? localProjects;
  const activeProjectId = contextValue ? contextValue.activeProjectId : localActiveProjectId;
  const setActiveProjectId = contextValue?.setActiveProjectId ?? setLocalActiveProjectId;
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [enabledSkills, setEnabledSkills] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('anticeil_atlas_enabled_skills');
      return raw ? JSON.parse(raw) : ['docx', 'pdf', 'pptx', 'xlsx'];
    } catch {
      return ['docx', 'pdf', 'pptx', 'xlsx'];
    }
  });
  const [connectedApps, setConnectedApps] = useState<string[]>([]);
  const [githubAccount, setGithubAccount] = useState<{ login?: string | null; avatarUrl?: string | null } | null>(null);
  const [connectingAppId, setConnectingAppId] = useState<string | null>(null);
  const [isCreateProjectOpen, setIsCreateProjectOpen] = useState(false);
  const [localManageModalSection, setLocalManageModalSection] = useState<'connectors' | 'skills' | null>(null);
  const manageModalSection = contextValue ? contextValue.manageModalSection : localManageModalSection;
  const setManageModalSection = contextValue?.setManageModalSection ?? setLocalManageModalSection;

  const workspaceHydratedRef = React.useRef(false);

  useEffect(() => {
    const userId = getActiveUserId(currentUser?.id);
    getGitHubConnectorStatus(userId)
      .then((status) => {
        const next = status.connected ? ['github'] : [];
        setConnectedApps(next);
        setGithubAccount(status.connected ? { login: status.login, avatarUrl: status.avatarUrl } : null);
        try {
          localStorage.setItem('anticeil_atlas_connectors', JSON.stringify(next));
        } catch {}
      })
      .catch(() => {});

    syncAiCreditsFromServer().then(setCreditsStatus).catch(() => {});

    api
      .get<{ projects?: AtlasProject[]; enabledSkills?: string[] }>('/v1/users/me/atlas-workspace')
      .then((ws) => {
        if (!ws) return;
        if (!contextValue && Array.isArray(ws.projects) && ws.projects.length > 0) {
          setLocalProjects(ws.projects);
          try {
            localStorage.setItem('anticeil_atlas_projects', JSON.stringify(ws.projects));
          } catch {}
        }
        if (Array.isArray(ws.enabledSkills) && ws.enabledSkills.length > 0) {
          setEnabledSkills(ws.enabledSkills);
          try {
            localStorage.setItem('anticeil_atlas_enabled_skills', JSON.stringify(ws.enabledSkills));
          } catch {}
        }
      })
      .catch(() => {})
      .finally(() => {
        workspaceHydratedRef.current = true;
      });
  }, [currentUser?.id, contextValue]);

  useEffect(() => {
    if (!workspaceHydratedRef.current) return;
    api
      .put('/v1/users/me/atlas-workspace', {
        projects,
        enabledSkills,
      })
      .catch(() => {});
  }, [projects, enabledSkills]);

  const recentFiles = useMemo(() => {
    const seen = new Set<string>();
    const list: { name: string; size?: number }[] = [];
    for (const f of attachedFiles) {
      if (!seen.has(f.name)) {
        seen.add(f.name);
        list.push({ name: f.name, size: f.size });
      }
    }
    for (const s of sessions) {
      for (const m of s.messages || []) {
        const matches = m.content?.match(/\[Lampiran:\s*([^\]]+)\]/g) || [];
        for (const tag of matches) {
          const name = tag.replace(/^\[Lampiran:\s*/, '').replace(/\]$/, '').trim();
          if (name && !seen.has(name)) {
            seen.add(name);
            list.push({ name });
          }
        }
      }
    }
    return list;
  }, [attachedFiles, sessions]);

  const [creditsStatus, setCreditsStatus] = useState<AiCreditsStatus>(() => getAiCreditsStatus());
  const [isCreditsDialogOpen, setIsCreditsDialogOpen] = useState(false);

  useEffect(() => {
    const handleCreditsUpdate = () => {
      setCreditsStatus(getAiCreditsStatus());
    };
    const handleBalanceChange = (e: Event) => {
      const detail = (e as CustomEvent<{ dew?: number; paidDew?: number; seasonalDew?: number }>).detail;
      if (typeof detail?.seasonalDew === 'number') {
        setCachedSeasonalDew(detail.seasonalDew);
      }
      if (typeof detail?.paidDew === 'number') {
        setCachedDewBalance(detail.paidDew);
      } else if (typeof detail?.dew === 'number') {
        setCachedDewBalance(detail.dew);
      } else {
        setCreditsStatus(getAiCreditsStatus());
      }
    };
    window.addEventListener('anticeil_ai_credits_updated', handleCreditsUpdate);
    window.addEventListener('anticeil_balance_changed', handleBalanceChange);
    window.addEventListener('storage', handleCreditsUpdate);
    return () => {
      window.removeEventListener('anticeil_ai_credits_updated', handleCreditsUpdate);
      window.removeEventListener('anticeil_balance_changed', handleBalanceChange);
      window.removeEventListener('storage', handleCreditsUpdate);
    };
  }, []);

  const handleSelectModel = (modelId: string) => {
    const usingOwnKey = Boolean(aiConfig.apiKey && aiConfig.apiKey.trim().length > 0 && aiConfig.provider !== 'groq');
    if (isProAiModelId(modelId) && !hasProAiModelAccess() && !usingOwnKey) {
      toast.info(t('Model AI Pro (120B / Reasoning / Pro) membutuhkan paket Nectar VIP atau Royal Enterprise.'));
      openUpgradeSubscription('nectar_boost');
      return;
    }
    setSelectedModel(modelId);
    saveStoredAiConfig(aiConfig.apiKey, modelId, aiConfig.provider, aiConfig.baseUrl);
    setAiConfig(getStoredAiConfig());
    const found = availableModels.find((m) => m.id === modelId);
    toast.success(t('Model aktif diubah ke {{model}}', { model: found?.name || modelId }));
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newFiles = Array.from(files);
    setAttachedFiles((prev) => [...prev, ...newFiles]);
    toast.success(t('{{count}} berkas ditambahkan', { count: newFiles.length }));
    e.target.value = '';
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  // Scroll to bottom on new message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  // Listen to preset prompt events from sidebar
  useEffect(() => {
    const handlePreset = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) {
        handleSendMessage(detail);
      }
    };
    window.addEventListener('anticeil_ai_preset_prompt', handlePreset);
    return () => window.removeEventListener('anticeil_ai_preset_prompt', handlePreset);
  }, [activeSession, isLoading]);

  // Build AI system context
  const systemContext: AiSystemContext = {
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
    apps: ANTICEIL_APPS.map((a) => ({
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
  };

  const handleSendMessage = async (promptToSend?: string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleSendMessage(promptToSend),
        t('Pusat Komando AI'),
        t('Masuk ke Anticeil untuk berinteraksi dan mengeksekusi perintah AI.'),
      );
      return;
    }
    const rawText = (promptToSend || inputPrompt).trim();
    if ((!rawText && attachedFiles.length === 0) || isLoading) return;

    const usingOwnApiKey = Boolean(aiConfig.apiKey && aiConfig.apiKey.trim().length > 0 && aiConfig.provider !== 'groq');
    if (isProAiModelId(selectedModel) && !hasProAiModelAccess() && !usingOwnApiKey) {
      toast.info(t('Model AI Pro membutuhkan paket Nectar VIP atau Royal Enterprise.'));
      openUpgradeSubscription('nectar_boost');
      return;
    }

    // Check AI credits or fallback Dew balance before sending
    const currentCredits = getAiCreditsStatus();
    if (!currentCredits.canSend && !usingOwnApiKey) {
      setIsCreditsDialogOpen(true);
      toast.error(t('Kredit AI harian dan saldo Dew Anda habis. Isi saldo Dew atau upgrade paket untuk melanjutkan.'));
      return;
    }

    setIsLoading(true);
    const creditResult = await consumeAiCredit(1, { modelId: selectedModel, usingOwnApiKey });
    setCreditsStatus(creditResult.status);
    if (!creditResult.success && !usingOwnApiKey) {
      setIsLoading(false);
      setIsCreditsDialogOpen(true);
      toast.error(t('Kredit AI harian dan saldo Dew Anda habis. Isi saldo Dew atau upgrade paket untuk melanjutkan.'));
      return;
    }

    let targetSession = activeSession;
    if (!targetSession && onCreateNewSession) {
      targetSession = await onCreateNewSession(rawText.slice(0, 36) || 'Berkas Lampiran');
    }
    if (!targetSession) {
      setIsLoading(false);
      return;
    }

    let textToSend = rawText;
    const filesToProcess = [...attachedFiles];
    setInputPrompt('');
    setAttachedFiles([]);

    if (filesToProcess.length > 0) {
      const fileSummaries = await Promise.all(
        filesToProcess.map(async (file) => {
          if (file.type.startsWith('text/') || file.name.match(/\.(txt|md|json|js|ts|tsx|jsx|css|html|csv)$/i)) {
            try {
              const content = await file.text();
              const truncated = content.length > 2500 ? content.slice(0, 2500) + '... (terpotong)' : content;
              return `\n[File: ${file.name}]\n\`\`\`\n${truncated}\n\`\`\``;
            } catch {
              return `\n[File: ${file.name} (${formatFileSize(file.size)})]`;
            }
          }
          return `\n[File: ${file.name} (${file.type || 'berkas'}, ${formatFileSize(file.size)})]`;
        })
      );
      textToSend = `${textToSend ? textToSend + '\n' : ''}${fileSummaries.join('\n')}`;
    }

    const userMessage: AiMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: textToSend,
      createdAt: new Date().toISOString(),
    };

    const currentMsgs = targetSession.messages || [];
    const updatedMessages = [...currentMsgs, userMessage];
    onUpdateSessionMessages(targetSession.id, updatedMessages);

    try {
      const currentConfig = {
        ...aiConfig,
        model: selectedModel,
      };

      const response = await executeAtlasAgentCommand({
        messages: updatedMessages,
        context: systemContext,
        config: currentConfig,
      });

      const { artifacts } = parseArtifactsFromMessage(response.replyText);

      const assistantMessage: AiMessage = {
        id: `msg_${Date.now()}_a`,
        role: 'assistant',
        content: response.replyText,
        createdAt: new Date().toISOString(),
        toolCalls: response.toolCalls,
        artifacts,
      };

      if (artifacts.length > 0) {
        setActiveArtifact(artifacts[0]);
      }

      onUpdateSessionMessages(targetSession.id, [...updatedMessages, assistantMessage]);
    } catch (err) {
      console.error('Failed to execute AI Command Center prompt:', err);
      toast.error(t('Gagal memproses perintah AI.'));
    } finally {
      setIsLoading(false);
    }
  };

  // Tool Call Actions Execution
  const handleExecuteTool = async (messageId: string, toolCall: AiToolCall) => {
    if (!activeSession) return;

    if (toolCall.function.name === 'launch_application') {
      const args = toolCall.parsedArgs as LaunchAppArgs;
      if (args.appId === 'apps-view' || args.appId === 'apps') {
        if (onOpenApps) {
          onOpenApps();
        } else if (typeof window !== 'undefined') {
          window.location.hash = '#apps';
          window.dispatchEvent(new CustomEvent('anticeil_navigate_view', { detail: 'apps' }));
        }
        toast.success(t('Halaman Aplikasi dibuka! 🚀'));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Halaman Aplikasi berhasil dibuka.'),
        });
        return;
      }

      const normalizedAppId =
        args.appId === 'jamspace-whiteboard'
          ? 'whiteboard'
          : args.appId === 'anticeil-chess'
            ? 'chess'
            : args.appId === 'share-screen'
              ? 'screenshare'
              : args.appId === 'charting'
                ? 'tradingview'
                : args.appId === 'platform' || args.appId === 'anticeil-platform' || args.appId === 'flow'
                  ? 'anticeil-flow'
                  : args.appId === 'youtube'
                    ? 'watch-together'
                    : args.appId;

      if (props.onLaunchStandalone) {
        const appName = args.appName || normalizedAppId;
        props.onLaunchStandalone(normalizedAppId);
        toast.success(t('Aplikasi {{appName}} dibuka dalam mode standalone! 🚀', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka dalam mode standalone.', { appName }),
        });
      } else if (onLaunchActivity) {
        const appName = args.appName || normalizedAppId;
        onLaunchActivity(normalizedAppId, false);
        toast.success(t('Aplikasi {{appName}} diluncurkan! 🚀', { appName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Aplikasi {{appName}} berhasil dibuka di workspace.', { appName }),
        });
      }
    } else if (toolCall.function.name === 'send_colony_channel_message') {
      const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;
      // Match colony and channel
      const targetColony = colonies.find(
        (c) =>
          c.name.toLowerCase().includes(args.colonyName.toLowerCase()) ||
          args.colonyName.toLowerCase().includes(c.name.toLowerCase()),
      );
      const targetChannel = channels.find(
        (ch) =>
          ch.name.toLowerCase().includes(args.channelName.toLowerCase()) ||
          args.channelName.toLowerCase().includes(ch.name.toLowerCase()),
      );

      const channelId = targetChannel?.id || 'general';
      try {
        if (onSendMessageToChannel) {
          await onSendMessageToChannel(channelId, args.content);
        }
        toast.success(t('Pesan berhasil dikirim ke #{{channel}}!', { channel: args.channelName }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Terkirim ke #{{channel}} di {{colony}}.', {
            channel: args.channelName,
            colony: targetColony?.name || args.colonyName,
          }),
          targetId: channelId,
        });
      } catch (e) {
        toast.error(t('Gagal mengirim pesan ke saluran.'));
      }
    } else if (toolCall.function.name === 'send_direct_message') {
      const args = toolCall.parsedArgs as SendDirectMessageArgs;
      try {
        if (onSendDirectMessage) {
          await onSendDirectMessage(args.recipient, args.content);
        }
        toast.success(t('Pesan langsung berhasil dikirim ke {{recipient}}!', { recipient: args.recipient }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: t('Pesan langsung terkirim ke {{recipient}}.', { recipient: args.recipient }),
        });
      } catch (e) {
        toast.error(t('Gagal mengirim pesan langsung.'));
      }
    } else if (toolCall.function.name === 'github_mcp_action') {
      const args = (toolCall.parsedArgs || {}) as Record<string, any>;
      try {
        const res = await api.post<{ success: boolean; action: string; data: any }>(
          '/v1/connectors/github/mcp',
          { ...args, userId: getActiveUserId(currentUser?.id) },
        );
        const summary = typeof res?.data === 'string'
          ? res.data
          : JSON.stringify(res?.data, null, 2).slice(0, 800);
        toast.success(t('MCP GitHub ({{action}}) berhasil dijalankan!', { action: args.action }));
        updateToolCallStatus(messageId, toolCall.id, 'executed', {
          success: true,
          message: summary || t('Tool GitHub {{action}} berhasil.', { action: args.action }),
        });
      } catch (err: any) {
        toast.error(err?.response?.data?.message || err?.message || t('Gagal menjalankan MCP GitHub. Pastikan konektor GitHub sudah terhubung.'));
      }
    }
  };

  const updateToolCallStatus = (
    messageId: string,
    toolCallId: string,
    status: 'executed' | 'cancelled',
    result?: any,
  ) => {
    if (!activeSession) return;
    const updated = activeSession.messages.map((m) => {
      if (m.id !== messageId || !m.toolCalls) return m;
      return {
        ...m,
        toolCalls: m.toolCalls.map((tc) =>
          tc.id === toolCallId ? { ...tc, status, result } : tc,
        ),
      };
    });
    onUpdateSessionMessages(activeSession.id, updated);
  };

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 min-w-0 w-full bg-background relative overflow-hidden select-none">
      {/* 1. App Bar Header */}
      <AtlasAgentHeader
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
        activeSessionTitle={activeSession?.title}
        isPinned={activeSession?.isPinned}
        onTogglePin={activeSession ? () => onTogglePinSession(activeSession.id) : undefined}
        onRename={activeSession ? (newTitle) => onRenameSession(activeSession.id, newTitle) : undefined}
        onDeleteSession={activeSession ? () => onDeleteSession(activeSession.id) : undefined}
        onClearSessionMessages={activeSession ? () => onClearSessionMessages(activeSession.id) : undefined}
        hasMessages={messages.length > 0}
        hasActiveArtifact={Boolean(activeArtifact || latestArtifact)}
        onToggleArtifactPanel={() => setActiveArtifact((prev) => (prev ? null : latestArtifact))}
        creditsStatus={creditsStatus}
        onOpenCreditsDialog={() => setIsCreditsDialogOpen(true)}
      />

      {/* Main Workspace Area (Split view when activeArtifact is open) */}
      <div ref={workspaceRef} className="flex flex-1 min-h-0 w-full overflow-hidden relative">
        {/* Left: Chat Feed & Command Input */}
        <div
          className={cn(
            'flex flex-col min-h-0 min-w-0 bg-background overflow-hidden',
            !isResizingArtifact && 'transition-all duration-150',
            activeArtifact
              ? 'hidden md:flex border-r border-border/80'
              : 'flex-1 w-full',
            activeArtifact && (artifactWidth ? 'flex-1' : 'md:basis-1/2 md:w-1/2 md:flex-1')
          )}
        >
          {/* 2. Messages & Capability Hero Feed (100% Symmetrical with App Bar via LAYOUT_PAGE_SPACING) */}
          <div
            className={cn(
              'flex-1 min-h-0 overflow-y-auto max-lg:scrollbar-none custom-scrollbar space-y-4 w-full',
              horizontalPadding || LAYOUT_PAGE_SPACING.BODY_HORIZONTAL,
              LAYOUT_PAGE_SPACING.VERTICAL,
            )}
          >
            {messages.length === 0 ? (
              <div className="max-w-2xl mx-auto py-8 sm:py-12 text-center space-y-6">
                <div className="flex justify-center">
                  <div className="relative size-24 sm:size-28 flex items-center justify-center p-1 group">
                    <img
                      src="/atlas-head.png"
                      alt={t('Atlas Mascot')}
                      className="size-full object-contain filter drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
                    {t('Atlas Agent - Asisten Pintar Anticeil')}
                  </h1>
                  <p className="text-xs sm:text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
                    {t('Halo! Saya Atlas, maskot dan asisten pintar Anticeil. Tanyakan apa saja, perintahkan untuk membuka aplikasi, membuat Artifact interaktif (game, kalkulator, UI), atau mengelola ekosistem Anticeil Anda!')}
                  </p>
                </div>

                {/* Quick Action Suggestion Cards (Reusable & DRY) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left pt-2">
                  {AI_COMMAND_PROMPTS.map((item) => (
                    <AiPromptCard
                      key={item.id}
                      item={item}
                      onClick={() => handleSendMessage(item.prompt)}
                    />
                  ))}
                </div>
              </div>
            ) : (
              <div className="w-full space-y-4">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex gap-3 ${
                      msg.role === 'user' ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {msg.role !== 'user' && (
                      <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5 p-0.5 overflow-hidden shadow-2xs">
                        <img src="/atlas-head.png" alt={t('Atlas')} className="size-full object-contain" />
                      </div>
                    )}

                    <div
                      className={`flex flex-col space-y-2 max-w-[92%] sm:max-w-[85%] lg:max-w-[80%] ${
                        msg.role === 'user' ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={cn(
                          'px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed',
                          msg.role === 'user'
                            ? 'bg-primary text-primary-foreground font-medium rounded-tr-xs shadow-xs whitespace-pre-wrap'
                            : 'bg-card border border-border/60 text-foreground rounded-tl-xs shadow-xs',
                        )}
                      >
                        {msg.role === 'user' ? (
                          msg.content
                        ) : (
                          <AiMarkdown
                            content={msg.content}
                            artifacts={msg.artifacts}
                            onOpenArtifact={(art) => setActiveArtifact(art)}
                            activeArtifactId={activeArtifact?.id}
                          />
                        )}
                      </div>

                  {/* Interactive Tool Calling Execution Cards */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="w-full space-y-2 mt-1">
                      {msg.toolCalls.map((tc) => (
                        <ToolExecutionCard
                          key={tc.id}
                          toolCall={tc}
                          onExecute={() => handleExecuteTool(msg.id, tc)}
                          onCancel={() => updateToolCallStatus(msg.id, tc.id, 'cancelled')}
                        />
                      ))}
                    </div>
                  )}

                  <span className="text-[10px] text-muted-foreground px-1">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>

                {msg.role === 'user' && (
                  <CommunityAvatar
                    name={currentUser?.name || 'User'}
                    imageUrl={currentUser?.imageUrl}
                    size={32}
                    className="shrink-0 mt-0.5"
                  />
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3 items-center text-muted-foreground text-xs py-2">
                <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 p-0.5 overflow-hidden">
                  <img src="/atlas-head.png" alt={t('Atlas')} className="size-full object-contain animate-bounce" />
                </div>
                <div className="flex items-center gap-1.5 bg-card px-3 py-2 rounded-xl border border-border/40">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                  <span>{t('Atlas sedang memproses perintah dengan Groq LPU...')}</span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* 3. Command Input Dock (Full width, Gemini-style prompt form with file upload + model selector) */}
      <div
        className={cn(
          'sticky bottom-0 z-20 shrink-0 bg-background flex flex-col w-full',
          LAYOUT_PAGE_SPACING.INPUT_DOCK_PADDING,
          horizontalPadding || LAYOUT_PAGE_SPACING.HORIZONTAL,
        )}
      >
        <div className="w-full flex flex-col gap-1.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="relative flex flex-col justify-center min-h-[52px] max-h-[50vh] rounded-[12px] bg-muted/70 dark:bg-card border border-border hover:border-foreground/30 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20 px-3 py-1.5 transition-all shadow-xs w-full"
          >
            {/* Hidden native file input */}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFileSelect}
            />

            {/* Attached file chips + active project & skill pills */}
            {(attachedFiles.length > 0 || activeProjectId || activeSkills.length > 0) && (
              <div className="flex flex-wrap gap-1.5 px-1.5 pb-2">
                {activeProjectId && (() => {
                  const proj = projects.find((p) => p.id === activeProjectId);
                  if (!proj) return null;
                  return (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 bg-primary/10 border border-primary/30 rounded-lg text-xs text-primary">
                      <Folder className="w-3.5 h-3.5 shrink-0" />
                      <span className="max-w-[140px] truncate font-medium">{proj.name}</span>
                      <button
                        type="button"
                        onClick={() => setActiveProjectId(null)}
                        className="hover:text-foreground ml-0.5 p-0.5 rounded-full cursor-pointer"
                        title={t('Lepas proyek')}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  );
                })()}
                {activeSkills.map((skillId) => (
                  <div
                    key={skillId}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/80 border border-border/80 rounded-lg text-xs text-foreground"
                  >
                    <SlidersHorizontal className="w-3 h-3 text-primary shrink-0" />
                    <span className="font-medium uppercase">{skillId}</span>
                    <button
                      type="button"
                      onClick={() => setActiveSkills((prev) => prev.filter((id) => id !== skillId))}
                      className="text-muted-foreground hover:text-foreground ml-0.5 p-0.5 rounded-full cursor-pointer"
                      title={t('Hapus keterampilan')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
                {attachedFiles.map((file, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-1.5 px-2.5 py-1 bg-muted/80 border border-border/80 rounded-lg text-xs text-foreground animate-in fade-in duration-150"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="max-w-[140px] truncate font-medium">{file.name}</span>
                    <span className="text-[10px] text-muted-foreground">({formatFileSize(file.size)})</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(idx)}
                      className="text-muted-foreground hover:text-foreground ml-1 p-0.5 rounded-full hover:bg-background cursor-pointer"
                      title={t('Hapus file')}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Input Row: [+] Prefix -> Textarea -> [Model Selector Dropdown] -> [Send Button] */}
            <div className="flex items-end gap-1.5 w-full">
              {/* + Prefix Grok-style Menu */}
              <AtlasPromptPlusMenu
                onUploadFile={() => {
                  if (!currentUser && requireAuth) {
                    requireAuth(
                      () => fileInputRef.current?.click(),
                      t('Unggah Dokumen'),
                      t('Masuk ke Anticeil untuk menganalisis file dan dokumen.'),
                    );
                    return;
                  }
                  fileInputRef.current?.click();
                }}
                projects={projects}
                activeProjectId={activeProjectId}
                onSelectProject={setActiveProjectId}
                onOpenCreateProject={() => setIsCreateProjectOpen(true)}
                activeSkills={activeSkills}
                enabledSkills={enabledSkills}
                onToggleSkill={(skillId) =>
                  setActiveSkills((prev) =>
                    prev.includes(skillId) ? prev.filter((id) => id !== skillId) : [...prev, skillId],
                  )
                }
                onOpenManageModal={(section) => setManageModalSection(section)}
                onOpenCreditsDialog={() => setIsCreditsDialogOpen(true)}
                recentFiles={recentFiles}
                onPickRecentFile={(fileName) => {
                  setInputPrompt((prev) => (prev ? `${prev} [Berkas: ${fileName}]` : `Analisis berkas ${fileName}: `));
                  textareaRef.current?.focus();
                }}
              />

              {/* Textarea */}
              <textarea
                ref={textareaRef}
                value={inputPrompt}
                onChange={(e) => setInputPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder={t("Tanya atau perintahkan Atlas (contoh: 'buatkan kalkulator', 'buka whiteboard', 'kirim DM')...")}
                className={cn(
                  "flex-1 resize-none border-0 bg-transparent py-2 px-2 text-xs leading-5 focus:outline-hidden placeholder:text-muted-foreground/60 transition-colors custom-scrollbar",
                  !inputPrompt
                    ? "h-[36px] min-h-[36px] max-h-[36px] overflow-hidden whitespace-nowrap text-ellipsis placeholder:truncate placeholder:whitespace-nowrap placeholder:overflow-hidden placeholder:text-ellipsis"
                    : "min-h-[36px] max-h-[156px] whitespace-pre-wrap break-words"
                )}
                rows={1}
              />

              {/* Right Controls: Model Selector + Send Button */}
              <div className="flex items-center gap-1.5 shrink-0 pr-0.5 mb-0.5">
                {/* Gemini-style Model Selector Dropdown */}
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button
                      type="button"
                      className="flex items-center gap-1 px-2 sm:px-2.5 py-1 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-accent/60 rounded-full border border-border/60 transition-colors cursor-pointer select-none"
                      title={t('Ganti Model AI')}
                    >
                      <span className="max-w-[70px] sm:max-w-[150px] truncate text-[11px] sm:text-xs">
                        {availableModels.find((m) => m.id === selectedModel)?.name.replace(' Versatile', '').replace(' Instant', '') || selectedModel || activeProviderMeta.shortName}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" side="top" sideOffset={8} className="w-72 p-1.5 max-h-80 overflow-y-auto">
                    <DropdownMenuLabel className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider px-2 py-1">
                      {activeProviderMeta.name} ({availableModels.length})
                    </DropdownMenuLabel>
                    {availableModels.length === 0 ? (
                      <div className="px-2 py-3 text-xs text-muted-foreground">
                        {t('Belum ada model terverifikasi. Buka Pengaturan Kunci API untuk cek model.')}
                      </div>
                    ) : (
                      availableModels.map((model) => {
                        const isSelected = model.id === selectedModel;
                        const usingOwnKey = Boolean(aiConfig.apiKey && aiConfig.apiKey.trim().length > 0 && aiConfig.provider !== 'groq');
                        const isLockedPro = isProAiModelId(model.id) && !hasProAiModelAccess() && !usingOwnKey;
                        return (
                          <DropdownMenuItem
                            key={model.id}
                            onClick={() => handleSelectModel(model.id)}
                            className="flex items-start gap-2 p-2 rounded-lg cursor-pointer"
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className={cn('text-xs font-semibold truncate', isSelected ? 'text-primary' : 'text-foreground')}>
                                  {model.name}
                                </span>
                                {isLockedPro && (
                                  <span className="text-[9px] px-1.5 py-0.2 rounded bg-primary/15 text-primary font-bold shrink-0">
                                    🔒 Pro (Nectar+)
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-muted-foreground line-clamp-1 mt-0.5">
                                {model.desc}
                              </p>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" />}
                          </DropdownMenuItem>
                        );
                      })
                    )}
                    <DropdownMenuSeparator className="my-1" />
                    <DropdownMenuItem
                      onClick={() => setIsSettingsOpen(true)}
                      className="flex items-center gap-2 p-2 rounded-lg cursor-pointer text-xs text-muted-foreground hover:text-foreground"
                    >
                      <Settings2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('Pengaturan Kunci API...')}</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>

                {/* Send Button */}
                <Button
                  type="submit"
                  size="icon"
                  disabled={(!inputPrompt.trim() && attachedFiles.length === 0) || isLoading}
                  className="h-8 w-8 bg-primary text-primary-foreground hover:opacity-90 rounded-full cursor-pointer shrink-0 disabled:opacity-40 shadow-xs"
                  title={t('Kirim Perintah')}
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>

    {/* Right: LibreChat-style Artifact Viewer Panel */}
    {activeArtifact && (
      <div
        className={cn(
          'relative flex flex-col min-h-0 min-w-0 overflow-hidden bg-card border-l border-border/80 animate-in slide-in-from-right-4 duration-200',
          'w-full',
          artifactWidth ? 'md:w-auto shrink-0' : 'md:basis-1/2 md:w-1/2 md:flex-1',
          !isResizingArtifact && 'transition-all duration-150'
        )}
        style={!isMobile && artifactWidth ? { width: `${artifactWidth}px`, flex: 'none' } : undefined}
      >
        {/* Desktop Resize Handle on Left Border of Artifact Panel */}
        <div
          role="separator"
          aria-orientation="vertical"
          title={t('Tarik untuk mengubah ukuran artifact (Double-klik untuk reset ke 50/50)')}
          onMouseDown={handleArtifactResizeStart}
          onDoubleClick={handleArtifactResizeReset}
          className="hidden md:flex absolute top-0 -left-1.5 w-3 h-full cursor-col-resize z-30 items-center justify-center select-none group"
        >
          <div
            className={cn(
              'w-1 h-8 rounded-full transition-colors',
              isResizingArtifact
                ? 'bg-primary'
                : 'bg-border/60 group-hover:bg-primary/80 group-hover:h-12'
            )}
          />
        </div>

        <ArtifactViewer
          artifact={activeArtifact}
          onClose={() => setActiveArtifact(null)}
        />
      </div>
    )}

    {/* Fullscreen drag overlay while resizing to prevent iframes from trapping mouse events */}
    {isResizingArtifact && (
      <div className="fixed inset-0 z-50 cursor-col-resize select-none" />
    )}
  </div>

  {/* AI Engine Settings Dialog */}
  <AiSettingsDialog
    isOpen={isSettingsOpen}
    onClose={() => setIsSettingsOpen(false)}
    onConfigSaved={() => {
      const updated = getStoredAiConfig();
      setAiConfig(updated);
      setSelectedModel(updated.model || '');
    }}
  />

  {/* AI Credits Exhausted / Upgrade Modal */}
  <AiCreditsDialog
    open={isCreditsDialogOpen}
    onOpenChange={setIsCreditsDialogOpen}
    status={creditsStatus}
  />

  {/* Prompt + Addons Dialogs (Proyek, Keterampilan, Connect Apps) */}
  <AtlasAddonsDialogs
    isCreateProjectOpen={isCreateProjectOpen}
    onCloseCreateProject={() => setIsCreateProjectOpen(false)}
    onCreateProject={(name, description) => {
      if (contextValue?.handleCreateProject) {
        contextValue.handleCreateProject(name, description);
      } else {
        const newProj: AtlasProject = { id: `proj_${Date.now()}`, name, description };
        const updated = [newProj, ...projects];
        setLocalProjects(updated);
        setActiveProjectId(newProj.id);
        try {
          localStorage.setItem('anticeil_atlas_projects', JSON.stringify(updated));
        } catch {}
      }
      toast.success(t('Proyek "{{name}}" dibuat', { name }));
    }}
    manageModalSection={manageModalSection}
    onChangeManageSection={setManageModalSection}
    connectedApps={connectedApps}
    connectingAppId={connectingAppId}
    githubAccount={githubAccount}
    onToggleConnector={async (appId) => {
      if (appId !== 'github' || connectingAppId) return;
      const isCurrentlyConnected = connectedApps.includes('github');
      const userId = getActiveUserId(currentUser?.id);
      setConnectingAppId('github');
      try {
        if (isCurrentlyConnected) {
          await disconnectGitHubOAuth(userId);
          setConnectedApps([]);
          setGithubAccount(null);
          try {
            localStorage.setItem('anticeil_atlas_connectors', JSON.stringify([]));
          } catch {}
          toast.success(t('Koneksi GitHub diputus'));
          return;
        }

        const res = await connectGitHubWithOAuth(userId);
        setConnectedApps(['github']);
        setGithubAccount({ login: res.login, avatarUrl: res.avatarUrl });
        try {
          localStorage.setItem('anticeil_atlas_connectors', JSON.stringify(['github']));
        } catch {}
        toast.success(
          t('GitHub terhubung (@{{login}}) via OAuth! MCP GitHub siap dipakai.', {
            login: res.login || 'GitHub',
          }),
        );
      } catch (err: any) {
        toast.error(err?.message || t('Gagal menghubungkan GitHub via OAuth.'));
      } finally {
        setConnectingAppId(null);
      }
    }}
    enabledSkills={enabledSkills}
    onToggleEnabledSkill={(skillId) => {
      const updated = enabledSkills.includes(skillId)
        ? enabledSkills.filter((id) => id !== skillId)
        : [...enabledSkills, skillId];
      setEnabledSkills(updated);
      try {
        localStorage.setItem('anticeil_atlas_enabled_skills', JSON.stringify(updated));
      } catch {}
    }}
  />
</div>
  );
}

/**
 * Interactive Tool Calling Card
 */
function ToolExecutionCard({
  toolCall,
  onExecute,
  onCancel,
}: {
  toolCall: AiToolCall;
  onExecute: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const isExecuted = toolCall.status === 'executed';
  const isCancelled = toolCall.status === 'cancelled';

  if (toolCall.function.name === 'launch_application') {
    const args = toolCall.parsedArgs as LaunchAppArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-primary/30 flex flex-col gap-2.5 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/20 text-primary flex items-center justify-center shrink-0">
              <Play className="w-3.5 h-3.5 fill-current" />
            </div>
            <div>
              <span className="text-xs font-bold text-foreground">
                {args.appId === 'apps-view' || args.appId === 'apps'
                  ? t('Buka: Aplikasi')
                  : t('Luncurkan Aplikasi: {{appName}}', { appName: args.appName || args.appId })}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {args.appId === 'apps-view' || args.appId === 'apps'
                  ? t('Katalog & eksplorasi aplikasi resmi Anticeil')
                  : t('Mode: Standalone Workspace (Layar Penuh Mandiri)')}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Diluncurkan')}
            </span>
          )}
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1.5 cursor-pointer shadow-xs"
            >
              <Play className="w-3 h-3 fill-current" /> {t('Buka Aplikasi Sekarang')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'send_colony_channel_message') {
    const args = toolCall.parsedArgs as SendColonyChannelMessageArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">📢</span>
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Kirim Pesan ke Saluran #{{channel}}', { channel: args.channelName })}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {t('Colony:')} {args.colonyName}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Terkirim')}
            </span>
          )}
        </div>

        <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90">
          "{args.content}"
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              <Send className="w-3 h-3" />{' '}
              {t('Kirim ke #{{channel}} Sekarang', { channel: args.channelName })}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'send_direct_message') {
    const args = toolCall.parsedArgs as SendDirectMessageArgs;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">✉️</span>
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Kirim Pesan Langsung (DM)')}
              </span>
              <span className="block text-[10px] text-muted-foreground">
                {t('Penerima:')} {args.recipient}
              </span>
            </div>
          </div>

          {isExecuted && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Terkirim')}
            </span>
          )}
        </div>

        <div className="p-2 rounded bg-background border border-border/40 text-xs font-mono text-foreground/90">
          "{args.content}"
        </div>

        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              <Send className="w-3 h-3" /> {t('Kirim DM Sekarang')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (toolCall.function.name === 'github_mcp_action') {
    const args = (toolCall.parsedArgs || {}) as Record<string, any>;
    return (
      <div className="p-3 rounded-xl bg-card border border-border flex flex-col gap-2 shadow-sm text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base">🐙</span>
            <div>
              <span className="text-xs font-bold text-foreground">
                {t('Aksi GitHub MCP ({{action}})', { action: args.action || 'query' })}
              </span>
              {(args.owner || args.repo) && (
                <span className="block text-[10px] text-muted-foreground">
                  {[args.owner, args.repo].filter(Boolean).join('/')}
                </span>
              )}
            </div>
          </div>
          {isExecuted && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-success-text bg-success/10 px-2 py-0.5 rounded-full border border-success/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {t('Dijalankan')}
            </span>
          )}
        </div>
        {toolCall.result?.message && (
          <pre className="p-2 rounded bg-background border border-border/40 text-[11px] font-mono text-foreground/90 whitespace-pre-wrap max-h-40 overflow-y-auto">
            {toolCall.result.message}
          </pre>
        )}
        {!isExecuted && !isCancelled && (
          <div className="flex items-center gap-2 pt-1 border-t border-border/40">
            <Button
              size="sm"
              onClick={onExecute}
              className="text-xs h-7 bg-primary text-primary-foreground font-semibold gap-1 cursor-pointer"
            >
              {t('Jalankan Aksi GitHub')}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={onCancel}
              className="text-xs h-7 text-muted-foreground hover:text-foreground"
            >
              {t('Batalkan')}
            </Button>
          </div>
        )}
      </div>
    );
  }

  return null;
}

export default AtlasAgentView;

// Backward-compatibility aliases
export const AiCommandCenterView = AtlasAgentView;
export type AiCommandCenterViewProps = AtlasAgentViewProps;
