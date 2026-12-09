import React, { useState, useMemo, useEffect } from 'react';
import {
  Rocket,
  Play,
  Gamepad2,
  Tv,
  Sparkles,
  Menu,
  Flame,
  Radio,
  Clock,
  X,
  Plus,
  Lock,
  Globe,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Code2,
  CheckCircle2,
  HelpCircle,
  Pencil,
  MoreVertical,
  Bot,
  Copy,
  Send,
  Webhook,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Separator } from '@/components/ui/separator';
import { ResponsiveSearchBar } from '@/components/ui/responsive-search-bar';
import { TopBarTabButton } from '@/components/ui/top-bar-tab-button';
import { EmptyState } from '@/components/ui/empty';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { toast } from 'sonner';
import {
  CHANNEL_HORIZONTAL_PADDING,
  CHANNEL_VERTICAL_PADDING,
  LAYOUT_PAGE_SPACING,
  TEXT_STYLES,
  BUTTON_STYLES,
  DIALOG_STYLES,
  SURFACE_STYLES,
  PageSectionHeader,
} from '@/lib/layout-constants';
import { cn } from '@/lib/utils';
import { resolveCssVarHex } from '@/lib/color-utils';
import {
  ANTICEIL_APPS,
  resolveAtlasCopilotAlias,
  type VoiceAppDefinition,
} from '@/features/voice/data/voice-activities';
import { clearChannelWatchCache } from '@/features/voice/components/activities/hooks/use-youtube-player';
import { appsApi } from '../api/apps-api';
import { webhooksApi, type ColonyWebhook } from '@/features/webhooks/api/webhooks-api';
import type { ColonyChannel, Colony, ColonyMember } from '@/chat/chat-types';
import { ActivityDestinationDialog } from './activity-destination-dialog';
import { StandaloneAppStage } from './standalone-app-stage';
import { AppDetailView } from './app-detail-view';
import { SidebarNavToggle } from '@/components/ui/sidebar-nav-toggle';
import { InboxPopover } from '@/features/inbox';
import { useTranslation } from '@/core/i18n';
import { userSettingsApi } from '@/features/user-settings/api/user-settings-api';
import { uploadMediaToR2 } from '@/lib/upload';
import { ActivityCard, resolveValidAppIcon } from './activity-card';
import { AppFormModal, EMPTY_APP_FORM, type AppFormState } from './app-form-modal';

export interface AppsViewProps {
  channels: ColonyChannel[];
  colonies?: Colony[];
  members?: ColonyMember[];
  currentUser?: any;
  socket?: any;
  activeCallChannelId?: string | null;
  onLaunchActivity: (appId: string, fromChat?: boolean, targetChannelId?: string, targetColonyId?: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
  onStartDM?: (member: ColonyMember) => void;
  setActiveColonyId?: (colonyId: string) => void;
  setActiveChannelId?: (chId: string) => void;
  selectedActivityAppId?: string | null;
  setSelectedActivityAppId?: (id: string | null) => void;
  isActivityOpen?: boolean;
  setIsActivityOpen?: (open: boolean) => void;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

interface ActivitySectionConfig {
  id: 'productivity' | 'game' | 'entertainment';
  title: string;
  description: string;
  icon: React.ElementType;
}

const ACTIVITY_SECTIONS: ActivitySectionConfig[] = [
  {
    id: 'productivity',
    title: 'Utilitas & Produktivitas',
    description: 'Papan tulis kolaboratif, berbagi layar, dan alat pendukung kerja tim.',
    icon: Sparkles,
  },
  {
    id: 'game',
    title: 'Game & Rekreasi',
    description: 'Mainkan berbagai mini-game multiplayer interaktif bersama di channel suara.',
    icon: Gamepad2,
  },
  {
    id: 'entertainment',
    title: 'Hiburan & Co-Watch',
    description: 'Nonton bareng video streaming dan nikmati konten hiburan secara sinkron.',
    icon: Tv,
  },
];

const CATEGORY_TABS = [
  { id: 'all', label: 'Semua' },
  { id: 'productivity', label: 'Utilitas' },
  { id: 'game', label: 'Game' },
  { id: 'entertainment', label: 'Hiburan' },
  { id: 'my-apps', label: 'Aplikasi Saya' },
] as const;

const MY_APPS_STORAGE_KEY = 'anticeil_my_custom_apps';

const RECENT_APPS_STORAGE_KEY = 'anticeil_recent_apps';
const MAX_RECENT_APPS = 10;
const DEFAULT_RECENT_IDS = ['atlas-copilot', 'watch-together', 'tradingview', 'chess', 'whiteboard', 'screenshare'];

export function AppsView({
  channels,
  colonies = [],
  members = [],
  currentUser,
  socket,
  activeCallChannelId,
  onLaunchActivity,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
  onStartDM,
  setActiveColonyId,
  setActiveChannelId,
  selectedActivityAppId,
  setSelectedActivityAppId,
  isActivityOpen,
  setIsActivityOpen,
  requireAuth,
}: AppsViewProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<'all' | 'entertainment' | 'game' | 'productivity' | 'my-apps'>('all');
  const [isDeveloperMode, setIsDeveloperMode] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    userSettingsApi.getSettings().then((settings) => {
      if (mounted && settings?.developer) {
        setIsDeveloperMode(Boolean(settings.developer.developerMode));
      }
    });
    const handleDevModeChanged = (e: any) => {
      const next = Boolean(e?.detail);
      setIsDeveloperMode(next);
      if (!next) {
        setActiveCategory((prev) => (prev === 'my-apps' ? 'all' : prev));
      }
    };
    window.addEventListener('anticeil_developer_mode_changed', handleDevModeChanged);
    return () => {
      mounted = false;
      window.removeEventListener('anticeil_developer_mode_changed', handleDevModeChanged);
    };
  }, []);
  const [appList, setAppList] = useState<VoiceAppDefinition[]>(ANTICEIL_APPS);
  const [myColonyWebhooks, setMyColonyWebhooks] = useState<ColonyWebhook[]>([]);
  const [isLoadingMyWebhooks, setIsLoadingMyWebhooks] = useState(false);

  // My Custom Apps State (Persisted in localStorage & developer-ready)
  const [myApps, setMyApps] = useState<VoiceAppDefinition[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(MY_APPS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return parsed.map((item) => ({
              ...item,
              icon: resolveValidAppIcon(item),
            }));
          }
        }
      } catch {}
    }
    return [];
  });

  const saveMyApps = (apps: VoiceAppDefinition[]) => {
    const sanitized = apps.map((item) => ({
      ...item,
      icon: resolveValidAppIcon(item),
    }));
    setMyApps(sanitized);
    try {
      const serializable = sanitized.map(({ icon: _icon, ...rest }) => rest);
      localStorage.setItem(MY_APPS_STORAGE_KEY, JSON.stringify(serializable));
    } catch {}
  };

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingAppId, setEditingAppId] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState<AppFormState>(EMPTY_APP_FORM);
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);

  const openCreateModal = () => {
    setEditingAppId(null);
    setCreateForm(EMPTY_APP_FORM);
    setIsCreateModalOpen(true);
  };

  const openEditModal = (app: any) => {
    setEditingAppId(app.id);
    setCreateForm({
      title: app.title || '',
      description: app.description || '',
      category: (app.category === 'game' || app.category === 'entertainment' ? app.category : 'productivity') as
        | 'productivity'
        | 'game'
        | 'entertainment',
      launchUrl: app.launchUrl || '',
      visibility: (app.visibility === 'public' ? 'public' : 'private') as 'private' | 'public',
      logoUrl: app.logoUrl || '',
      bannerImage: app.bannerImage || '',
      termsUrl: app.termsUrl || '',
      privacyUrl: app.privacyUrl || '',
      supportUrl: app.supportUrl || '',
    });
    setIsCreateModalOpen(true);
  };

  const handleUploadAsset = async (field: 'logoUrl' | 'bannerImage', file?: File) => {
    if (!file) return;
    const setLoading = field === 'logoUrl' ? setIsUploadingLogo : setIsUploadingBanner;
    setLoading(true);
    try {
      const res = await uploadMediaToR2(file);
      if (res.url) {
        setCreateForm((prev) => ({ ...prev, [field]: res.url }));
        toast.success(field === 'logoUrl' ? t('Logo aplikasi berhasil diunggah') : t('Banner aplikasi berhasil diunggah'));
      } else {
        toast.error(t('Gagal mengunggah gambar'));
      }
    } catch {
      toast.error(t('Gagal mengunggah gambar'));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.title.trim()) {
      toast.error(t('Nama aplikasi harus diisi'));
      return;
    }

    const cleanDesc = createForm.description.trim() || t('Aplikasi kustom buatan Anda');
    const cleanIcon = createForm.category === 'game' ? Gamepad2 : createForm.category === 'entertainment' ? Tv : Sparkles;

    if (editingAppId) {
      const updated = myApps.map((a: any) => {
        if (a.id !== editingAppId) return a;
        const nextApp = {
          ...a,
          title: createForm.title.trim(),
          category: createForm.category,
          icon: cleanIcon,
          tagline: cleanDesc,
          description: cleanDesc,
          overviewLong: cleanDesc,
          visibility: createForm.visibility,
          badge: createForm.visibility === 'public' ? (a.isVerified ? t('VERIFIED') : t('KOMUNITAS')) : t('PRIVATE'),
          launchUrl: createForm.launchUrl.trim() || undefined,
          logoUrl: createForm.logoUrl.trim() || undefined,
          bannerImage: createForm.bannerImage.trim() || undefined,
          termsUrl: createForm.termsUrl.trim() || undefined,
          privacyUrl: createForm.privacyUrl.trim() || undefined,
          supportUrl: createForm.supportUrl.trim() || undefined,
        };
        appsApi.updateApp(editingAppId, nextApp).catch(() => {});
        return nextApp;
      });
      saveMyApps(updated);
      setIsCreateModalOpen(false);
      setEditingAppId(null);
      setCreateForm(EMPTY_APP_FORM);
      toast.success(t('Aplikasi berhasil diperbarui!'));
      return;
    }

    const newAppId = `custom-app-${Date.now()}`;
    const newApp: any = {
      id: newAppId,
      title: createForm.title.trim(),
      developer: currentUser?.name || currentUser?.username || t('Anda'),
      category: createForm.category,
      bannerGradient: 'from-primary via-accent-indigo to-accent-purple',
      bannerImage: createForm.bannerImage.trim() || undefined,
      logoUrl: createForm.logoUrl.trim() || undefined,
      iconBg: 'bg-primary/10 border border-primary/20',
      iconColor: 'text-primary',
      icon: cleanIcon,
      tagline: cleanDesc,
      description: cleanDesc,
      accentColor: resolveCssVarHex('--primary', '#026fe4'),
      badge: createForm.visibility === 'public' ? t('KOMUNITAS') : t('PRIVATE'),
      colonyCount: 0,
      supportedLanguages: ['Bahasa Indonesia', 'English (US)'],
      screenshots: createForm.bannerImage.trim() ? [createForm.bannerImage.trim()] : [],
      overviewLong: cleanDesc,
      visibility: createForm.visibility,
      isVerified: false,
      isCustom: true,
      launchUrl: createForm.launchUrl.trim() || undefined,
      termsUrl: createForm.termsUrl.trim() || undefined,
      privacyUrl: createForm.privacyUrl.trim() || undefined,
      supportUrl: createForm.supportUrl.trim() || undefined,
    };

    const updated = [newApp, ...myApps];
    saveMyApps(updated);
    appsApi.registerApp(newApp).catch(() => {});
    setIsCreateModalOpen(false);
    setCreateForm(EMPTY_APP_FORM);
    toast.success(t('Aplikasi berhasil dibuat!'));
  };

  const handleToggleVisibility = (appId: string) => {
    const updated = myApps.map((a: any) => {
      if (a.id === appId) {
        const nextVis = a.visibility === 'public' ? 'private' : 'public';
        const nextBadge = nextVis === 'public' ? (a.isVerified ? 'VERIFIED' : t('KOMUNITAS')) : t('PRIVATE');
        appsApi.updateApp(appId, { visibility: nextVis, badge: nextBadge }).catch(() => {});
        return {
          ...a,
          visibility: nextVis,
          badge: nextBadge,
        };
      }
      return a;
    });
    saveMyApps(updated);
    toast.info(t('Visibilitas aplikasi berhasil diperbarui'));
  };

  const handleDeleteCustomApp = (appId: string) => {
    const updated = myApps.filter((a) => a.id !== appId);
    saveMyApps(updated);
    appsApi.deleteApp(appId).catch(() => {});
    toast.success(t('Aplikasi berhasil dihapus'));
  };

  // Standalone App State: When opened directly from the main AppsView
  const [standaloneApp, setStandaloneApp] = useState<VoiceAppDefinition | null>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('activity');
      if (param) {
        const canonical = resolveAtlasCopilotAlias(param).canonicalId || param;
        return (
          ANTICEIL_APPS.find((a) => a.id === param) ||
          ANTICEIL_APPS.find((a) => a.id === canonical) ||
          null
        );
      }
    }
    return null;
  });

  // Realtime two-way synchronization with global activity state
  useEffect(() => {
    if (!selectedActivityAppId || isActivityOpen === false) {
      setStandaloneApp(null);
    } else if (selectedActivityAppId && isActivityOpen && !activeCallChannelId) {
      const app =
        appList.find((a) => a.id === selectedActivityAppId) ||
        ANTICEIL_APPS.find((a) => a.id === selectedActivityAppId) ||
        null;
      if (app) {
        setStandaloneApp(app);
      }
    }
  }, [selectedActivityAppId, isActivityOpen, activeCallChannelId, appList]);

  // Realtime global activity close event listener
  useEffect(() => {
    const handleClose = () => {
      setStandaloneApp(null);
    };
    const handleLaunch = (e: any) => {
      const targetId = e?.detail?.appId;
      if (targetId) {
        const app =
          appList.find((a) => a.id === targetId) ||
          ANTICEIL_APPS.find((a) => a.id === targetId) ||
          null;
        if (app) {
          if (app.voiceOnly && !app.supportsStandalone) {
            setSelectedAppForLaunch(app);
            setIsLaunchDialogOpen(true);
            return;
          }
          setStandaloneApp(app);
        }
      }
    };
    window.addEventListener('anticeil_activity_close', handleClose);
    window.addEventListener('anticeil_launch_standalone', handleLaunch);
    return () => {
      window.removeEventListener('anticeil_activity_close', handleClose);
      window.removeEventListener('anticeil_launch_standalone', handleLaunch);
    };
  }, [appList]);

  // Discord-style App Detail View State: Clean catalog -> detail page -> launch
  const [selectedDetailApp, setSelectedDetailApp] = useState<VoiceAppDefinition | null>(() => {
    if (typeof window !== 'undefined') {
      const appParam = new URLSearchParams(window.location.search).get('app');
      if (appParam) {
        return ANTICEIL_APPS.find((a) => a.id === appParam) || null;
      }
    }
    return null;
  });

  // Recent Apps Tracking (Ordered from most recently opened to oldest, max 10)
  const [recentAppIds, setRecentAppIds] = useState<string[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(RECENT_APPS_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const sanitized = parsed.map((id) =>
              id === 'anticeil-platform' || id === 'platform' || id === 'flow' ? 'anticeil-flow' : id
            );
            const deduped = Array.from(new Set(sanitized)).slice(0, MAX_RECENT_APPS);
            try {
              localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(deduped));
            } catch {}
            return deduped;
          }
        }
      } catch {}
    }
    return DEFAULT_RECENT_IDS.slice(0, MAX_RECENT_APPS);
  });

  const trackRecentApp = (rawAppId: string) => {
    const appId =
      rawAppId === 'anticeil-platform' || rawAppId === 'platform' || rawAppId === 'flow'
        ? 'anticeil-flow'
        : rawAppId;
    setRecentAppIds((prev) => {
      const updated = [appId, ...prev.filter((id) => id !== appId && id !== 'anticeil-platform' && id !== 'platform' && id !== 'flow')].slice(0, MAX_RECENT_APPS);
      try {
        localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleRemoveRecentApp = (e: React.MouseEvent, appId: string) => {
    e.stopPropagation();
    setRecentAppIds((prev) => {
      const updated = prev.filter((id) => id !== appId);
      try {
        localStorage.setItem(RECENT_APPS_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const recentApps = useMemo(() => {
    const list: VoiceAppDefinition[] = [];
    for (const rawId of recentAppIds.slice(0, MAX_RECENT_APPS)) {
      const id =
        rawId === 'anticeil-platform' || rawId === 'platform' || rawId === 'flow'
          ? 'anticeil-flow'
          : rawId;
      const found = appList.find((a) => a.id === id);
      if (found && !list.some((item) => item.id === found.id)) {
        list.push(found);
      }
    }
    return list.slice(0, MAX_RECENT_APPS);
  }, [recentAppIds, appList]);

  const handleOpenDetail = (app: VoiceAppDefinition) => {
    trackRecentApp(app.id);
    setSelectedDetailApp(app);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('app', app.id);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const handleBackFromDetail = () => {
    setSelectedDetailApp(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('app');
      window.history.replaceState(null, '', url.toString());
    }
  };

  useEffect(() => {
    let isMounted = true;
    appsApi.getApps().then((apps) => {
      if (isMounted && Array.isArray(apps) && apps.length > 0) {
        setAppList(apps);
        // Sync user's DB custom apps into myApps if missing from localStorage
        const uid = currentUser?.id;
        const uemail = String(currentUser?.email || '').toLowerCase().trim();
        if (uid || uemail) {
          const ownedDbApps = apps.filter(
            (a: any) =>
              (uid && a.creatorId === uid) ||
              (uemail && String(a.creatorEmail || '').toLowerCase().trim() === uemail),
          );
          if (ownedDbApps.length > 0) {
            setMyApps((prev) => {
              const existingIds = new Set(prev.map((p) => p.id));
              const missing = ownedDbApps.filter((a) => !existingIds.has(a.id));
              if (missing.length === 0) return prev;
              return [...missing, ...prev];
            });
          }
        }
        setSelectedDetailApp((prev) => {
          if (!prev) return null;
          return apps.find((a) => a.id === prev.id) || prev;
        });
      }
    });
    return () => {
      isMounted = false;
    };
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    let isMounted = true;
    if (!isDeveloperMode && activeCategory !== 'my-apps') return;
    setIsLoadingMyWebhooks(true);
    webhooksApi
      .getMyWebhooks()
      .then((list) => {
        if (isMounted) setMyColonyWebhooks(list);
      })
      .finally(() => {
        if (isMounted) setIsLoadingMyWebhooks(false);
      });
    return () => {
      isMounted = false;
    };
  }, [isDeveloperMode, activeCategory, currentUser?.id]);

  const [selectedAppForLaunch, setSelectedAppForLaunch] = useState<VoiceAppDefinition | null>(null);
  const [isLaunchDialogOpen, setIsLaunchDialogOpen] = useState(false);

  const featuredApp = useMemo(() => {
    return appList.find((a) => a.id === 'atlas-copilot') || appList[0] || ANTICEIL_APPS[0];
  }, [appList]);

  const allCombinedApps = useMemo(() => {
    const customPublicOrOwned = myApps.map((a: any) => ({
      ...a,
      isCustom: true,
    }));
    const existingIds = new Set(appList.map((a) => a.id));
    const newCustom = customPublicOrOwned.filter((a) => !existingIds.has(a.id));
    return [...appList, ...newCustom];
  }, [appList, myApps]);

  const filteredMyWebhooks = useMemo(() => {
    if (!searchQuery.trim()) return myColonyWebhooks;
    const q = searchQuery.toLowerCase();
    return myColonyWebhooks.filter(
      (wh) =>
        wh.name.toLowerCase().includes(q) ||
        (wh.colonyName || '').toLowerCase().includes(q) ||
        (wh.channelName || '').toLowerCase().includes(q),
    );
  }, [myColonyWebhooks, searchQuery]);

  const filteredApps = useMemo(() => {
    if (activeCategory === 'my-apps') {
      return myApps.filter((app) => {
        if (!searchQuery.trim()) return true;
        return (
          app.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.description.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
    }

    return allCombinedApps.filter((app: any) => {
      const isMyCustom = myApps.some((m) => m.id === app.id);
      const isPublic = app.visibility === 'public' || (!app.visibility && !isMyCustom);

      // Search mode: searches across all public apps & user's own apps
      if (searchQuery.trim()) {
        const matchesSearch =
          app.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
          app.developer?.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesCat = activeCategory === 'all' || app.category === activeCategory;
        return matchesSearch && matchesCat && (isPublic || isMyCustom);
      }

      // Default browse mode (no search query):
      // STRICT CURATION: Only show Official Anticeil apps OR Verified community apps!
      // Unverified community apps do not appear in the main explore tab without a search query.
      const isOfficial = !app.isCustom || app.developer?.toLowerCase().includes('anticeil');
      const isVerified = Boolean(app.isVerified || app.isPromoted);

      if (!isOfficial && !isVerified) {
        return false;
      }

      const matchesCat = activeCategory === 'all' || app.category === activeCategory;
      return matchesCat;
    });
  }, [allCombinedApps, myApps, searchQuery, activeCategory]);

  const handleLaunchStandalone = (appOrId: VoiceAppDefinition | string) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleLaunchStandalone(appOrId),
        t('Buka Aktivitas'),
        t('Masuk ke Anticeil untuk menggunakan aktivitas dan aplikasi ini.'),
      );
      return;
    }
    const app = typeof appOrId === 'string'
      ? appList.find((a) => a.id === appOrId) || ANTICEIL_APPS.find((a) => a.id === appOrId) || null
      : appOrId;
    if (app) {
      if (app.voiceOnly && !app.supportsStandalone) {
        handleOpenSendToChannel(app);
        return;
      }
      trackRecentApp(app.id);
      const isFloatingAi = resolveAtlasCopilotAlias(app.id).canonicalId === 'atlas-copilot';
      if (activeCallChannelId && socket && !isFloatingAi) {
        socket.emit('COMMUNITY_CALL_ACTIVITY_EVENT', {
          channelId: activeCallChannelId,
          action: 'ACTIVITY_STOP',
          payload: {},
        });
      }
      setStandaloneApp(app);
      setSelectedActivityAppId?.(app.id);
      setIsActivityOpen?.(true);
      const url = new URL(window.location.href);
      url.searchParams.set('activity', app.id);
      window.history.replaceState(null, '', url.toString());
    }
  };

  const handleOpenSendToChannel = (app: VoiceAppDefinition) => {
    if (!currentUser && requireAuth) {
      requireAuth(
        () => handleOpenSendToChannel(app),
        t('Kirim ke Saluran'),
        t('Masuk ke Anticeil untuk meluncurkan aktivitas ke saluran.'),
      );
      return;
    }
    if (app.voiceOnly && activeCallChannelId) {
      const activeVoiceCh = channels.find(
        (c) => c.id === activeCallChannelId && c.type === 'voice',
      );
      if (activeVoiceCh) {
        trackRecentApp(app.id);
        setStandaloneApp(null);
        onLaunchActivity(app.id, false, activeVoiceCh.id, activeVoiceCh.colonyId);
        return;
      }
    }
    setSelectedAppForLaunch(app);
    setIsLaunchDialogOpen(true);
  };

  const handleConfirmLaunch = (options: {
    targetType: 'dm' | 'server';
    colonyId?: string;
    channelId: string;
    targetName: string;
    appId: string;
    member?: ColonyMember;
  }) => {
    // Auto-close standalone session when sending/launching into channel
    trackRecentApp(options.appId);
    setStandaloneApp(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('activity');
    window.history.replaceState(null, '', url.toString());

    if (options.targetType === 'server') {
      if (options.colonyId && setActiveColonyId) {
        setActiveColonyId(options.colonyId);
      }
      if (options.channelId && setActiveChannelId) {
        setActiveChannelId(options.channelId);
      }
      onLaunchActivity(options.appId, false, options.channelId, options.colonyId);
    } else {
      if (options.member && onStartDM) {
        onStartDM(options.member);
      } else {
        if (setActiveColonyId) setActiveColonyId('anticeil');
        if (options.channelId && setActiveChannelId) {
          setActiveChannelId(options.channelId);
        }
      }
      onLaunchActivity(options.appId, false, options.channelId, 'anticeil');
    }
  };

  const visibleSections = useMemo(() => {
    return ACTIVITY_SECTIONS.filter((section) => {
      if (activeCategory !== 'all' && activeCategory !== section.id) {
        return false;
      }
      return true;
    });
  }, [activeCategory]);

  // If user launched an activity standalone from this main AppsView page:
  if (standaloneApp) {
    return (
      <>
        <StandaloneAppStage
          app={standaloneApp}
          onClose={() => {
            const standaloneId = `standalone-${standaloneApp.id}`;
            clearChannelWatchCache(standaloneId);
            clearChannelWatchCache();
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('anticeil_activity_close', { detail: { channelId: standaloneId } }));
            }
            setStandaloneApp(null);
            setSelectedActivityAppId?.(null);
            setIsActivityOpen?.(false);
            const url = new URL(window.location.href);
            url.searchParams.delete('activity');
            window.history.replaceState(null, '', url.toString());
          }}
          onOpenSendToChannel={() => handleOpenSendToChannel(standaloneApp)}
          currentUser={currentUser}
          socket={socket}
          onOpenSidebar={onOpenSidebar}
          horizontalPadding={horizontalPadding}
        />

        {/* Modal Dialog: Kirim ke Channel / DM dari dalam sesi Standalone */}
        <ActivityDestinationDialog
          open={isLaunchDialogOpen}
          onOpenChange={setIsLaunchDialogOpen}
          app={selectedAppForLaunch}
          colonies={colonies}
          channels={channels}
          members={members}
          onConfirmLaunch={handleConfirmLaunch}
          onLaunchStandalone={handleLaunchStandalone}
        />
      </>
    );
  }

  // If user selected an activity to view its full Discord-style App Detail page:
  if (selectedDetailApp) {
    return (
      <>
        <AppDetailView
          app={selectedDetailApp}
          allApps={allCombinedApps}
          colonies={colonies}
          currentUser={currentUser}
          onBack={handleBackFromDetail}
          onLaunchStandalone={handleLaunchStandalone}
          onOpenSendToChannel={handleOpenSendToChannel}
          onSelectOtherApp={handleOpenDetail}
          onAppUpdated={(updated) => {
            setAppList((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
            setMyApps((prev) => {
              const exists = prev.some((a) => a.id === updated.id);
              if (!exists) return prev;
              const next = prev.map((a) => (a.id === updated.id ? updated : a));
              try {
                localStorage.setItem(MY_APPS_STORAGE_KEY, JSON.stringify(next));
              } catch {}
              return next;
            });
            setSelectedDetailApp(updated);
          }}
          horizontalPadding={horizontalPadding}
          verticalPadding={verticalPadding}
        />

        {/* Modal Dialog: Kirim ke Channel / DM dari dalam detail view */}
        <ActivityDestinationDialog
          open={isLaunchDialogOpen}
          onOpenChange={setIsLaunchDialogOpen}
          app={selectedAppForLaunch}
          colonies={colonies}
          channels={channels}
          members={members}
          onConfirmLaunch={handleConfirmLaunch}
          onLaunchStandalone={handleLaunchStandalone}
        />
      </>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      {/* ── Single App Bar (h-12) ─────────────────────────── */}
      <div className={cn('sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background gap-2 overflow-hidden', horizontalPadding)}>
        <SidebarNavToggle onClick={onOpenSidebar} />

        {/* Category Tabs: 100% DRY TopBarTabButton */}
        <div className="flex-1 min-w-0 flex items-center gap-1 shrink-0 overflow-x-auto scrollbar-none touch-pan-x">
          {CATEGORY_TABS.filter((tab) => tab.id !== 'my-apps' || isDeveloperMode).map((tab) => (
            <React.Fragment key={tab.id}>
              {tab.id === 'my-apps' && (
                <span className="h-4 w-px bg-border mx-1 shrink-0" aria-hidden="true" />
              )}
              <TopBarTabButton
                active={activeCategory === tab.id}
                onClick={() => setActiveCategory(tab.id)}
              >
                {t(tab.label)}
              </TopBarTabButton>
            </React.Fragment>
          ))}
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-2 shrink-0">
          <ResponsiveSearchBar
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder={t('Cari aktivitas...')}
            inputWidth="w-36 sm:w-44 md:w-48"
          />
        </div>
      </div>

      {/* ── Main Scroll Area ──────────────────────────────────────── */}
      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, LAYOUT_PAGE_SPACING.SECTION_SPACING, verticalPadding)}>
        {/* Featured Hero Banner: Discord style with landscape artwork backdrop */}
        {!searchQuery && activeCategory === 'all' && (
          <div
            onClick={() => handleOpenDetail(featuredApp)}
            className="relative overflow-hidden rounded-2xl border border-border/80 shadow-2xl cursor-pointer group bg-scrim min-h-[180px] sm:min-h-[220px] flex flex-col justify-end p-5 sm:p-7 transition-all hover:border-primary/50"
          >
            {/* Background Artwork Image */}
            {featuredApp.bannerImage && (
              <img
                src={featuredApp.bannerImage}
                alt={featuredApp.title}
                className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
            )}
            {/* Dark Gradient Overlay for high readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-scrim via-scrim/65 to-scrim/30" />

            {/* Content on top */}
            <div className="relative z-10 flex items-center justify-between gap-4 w-full">
              {/* Left: Info */}
              <div className="space-y-2 max-w-2xl min-w-0 flex-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground shadow-sm">
                  <Flame className="w-3 h-3 fill-current" /> {t('UNGGULAN')}
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-scrim-foreground tracking-tight drop-shadow-md group-hover:text-primary transition-colors">
                  {featuredApp.title}
                </h2>
                <p className="text-xs sm:text-sm text-scrim-muted leading-relaxed font-medium line-clamp-2 drop-shadow-xs max-w-xl">
                  {featuredApp.description}
                </p>
              </div>

              {/* Right: YouTube / App Logo */}
              <div className="shrink-0 flex items-center justify-center pl-2">
                {featuredApp.id === 'watch-together' || featuredApp.id === 'youtube' ? (
                  <div className="size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl bg-qr-bg flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border">
                    <svg
                      className="w-8 h-6 sm:w-11 sm:h-8 md:w-12 md:h-9 text-brand-youtube fill-current drop-shadow-xs"
                      viewBox="0 0 24 24"
                    >
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                  </div>
                ) : (
                  <div
                    className={cn(
                      'size-14 sm:size-18 md:size-20 rounded-2xl sm:rounded-3xl flex items-center justify-center shadow-2xl shadow-scrim group-hover:scale-105 group-hover:rotate-2 transition-all duration-300 border border-scrim-border overflow-hidden',
                      featuredApp.logoUrl ? 'bg-card' : featuredApp.iconBg || 'bg-primary',
                      !featuredApp.logoUrl && (featuredApp.iconColor || 'text-primary-foreground')
                    )}
                  >
                    {featuredApp.logoUrl ? (
                      <img src={featuredApp.logoUrl} alt={featuredApp.title} className="w-full h-full object-cover" />
                    ) : (
                      (() => {
                        const FeaturedIcon = resolveValidAppIcon(featuredApp);
                        return <FeaturedIcon className="w-7 h-7 sm:w-9 sm:h-9 md:w-10 md:h-10" />;
                      })()
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ── Aplikasi yang Digunakan Sebelumnya (Recent Apps Strip matching Image 1) ── */}
        {!searchQuery && activeCategory === 'all' && recentApps.length > 0 && (
          <div className="space-y-3 pt-1">
            <PageSectionHeader
              icon={Clock}
              title={t('Aplikasi yang Digunakan Sebelumnya')}
              count={recentApps.length}
              description={t('Diurutkan dari yang paling baru dibuka')}
            />

            {/* Horizontal Row of Squircle Icon Buttons (100% Match to User Screenshot) */}
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 touch-pan-x">
              {recentApps.map((app) => {
                const AppIcon = resolveValidAppIcon(app);
                return (
                  <TooltipProvider key={app.id} delayDuration={150}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          onClick={() => handleOpenDetail(app)}
                          className="group relative flex flex-col items-center cursor-pointer shrink-0"
                        >
                          {/* Squircle Button matching Discord Style */}
                          <div
                            className={cn(
                              'w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-card border border-border/80 flex items-center justify-center transition-all duration-200 group-hover:scale-105 active:scale-95 group-hover:border-primary/50 group-hover:shadow-lg shadow-xs relative overflow-hidden',
                            )}
                          >
                            {/* Inner Colored Squircle Icon Container */}
                            <div
                              className={cn(
                                'w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shadow-xs transition-transform group-hover:scale-105',
                                app.iconBg || 'bg-primary',
                                app.iconColor || 'text-primary-foreground'
                              )}
                            >
                              <AppIcon className="w-5 h-5 sm:w-5 sm:h-5" />
                            </div>

                            {/* Remove from Recents / Quick Uninstall Action */}
                            <button
                              type="button"
                              onClick={(e) => handleRemoveRecentApp(e, app.id)}
                              className="group/btn absolute top-1 right-1 size-4.5 rounded-full bg-background/90 hover:bg-destructive-solid border border-border/80 hover:border-destructive items-center justify-center opacity-0 group-hover:opacity-100 transition-all z-20 flex shadow-sm cursor-pointer"
                              title={t('Hapus dari riwayat')}
                              aria-label={t('Hapus dari riwayat')}
                            >
                              <X className="w-2.5 h-2.5 stroke-[2.8] text-foreground/80 group-hover/btn:text-destructive-foreground group-hover/btn:stroke-current transition-colors" />
                            </button>
                          </div>

                          {/* App Title Label */}
                          <span className="text-[11px] font-semibold text-foreground/90 group-hover:text-primary transition-colors truncate max-w-[70px] sm:max-w-[76px] text-center mt-1.5 drop-shadow-2xs">
                            {app.title}
                          </span>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="bottom" className="text-xs font-semibold p-2">
                        <p className="font-bold text-foreground">{app.title}</p>
                        <p className="text-[10px] text-muted-foreground font-normal max-w-[200px]">{app.tagline || app.description}</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Tab: Aplikasi Saya (Developer Portal) vs Explore ── */}
        {activeCategory === 'my-apps' ? (
          <div className="space-y-6">
            {(filteredApps.length > 0 || filteredMyWebhooks.length > 0) && (
              <div className="flex items-center justify-between gap-3">
                <PageSectionHeader
                  icon={Code2}
                  title={t('Aplikasi Saya')}
                  count={filteredApps.length}
                />
                <Button
                  size="sm"
                  onClick={openCreateModal}
                  className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shrink-0 cursor-pointer h-8 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t('Buat Aplikasi Baru')}</span>
                </Button>
              </div>
            )}

            {/* List or Empty State */}
            {filteredApps.length === 0 && filteredMyWebhooks.length === 0 && !isLoadingMyWebhooks ? (
              <EmptyState
                icon={<Code2 className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                title={searchQuery ? t('Tidak Ada Aplikasi Cocok') : t('Belum Ada Aplikasi Kustom')}
                description={
                  searchQuery
                    ? t('Tidak ada aplikasi yang cocok dengan "{{query}}".', { query: searchQuery })
                    : t('Bangun aplikasi interaktif, bot, atau integrasi webhook Anda menggunakan @anticeil/sdk dan jalankan langsung di Anticeil.')
                }
                action={
                  <Button
                    onClick={openCreateModal}
                    className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{t('Buat Aplikasi Pertama')}</span>
                  </Button>
                }
              />
            ) : (
              <>
                {filteredApps.length > 0 && (
                  <div className={SURFACE_STYLES.CARD_GRID}>
                    {filteredApps.map((app: any) => {
                      const isPublic = app.visibility === 'public';
                      return (
                        <ActivityCard
                          key={app.id}
                          app={app}
                          onOpenDetail={handleOpenDetail}
                          showStatusBadges
                          showLaunchUrl
                          footer={
                            <>
                              <div className="flex items-center gap-1">
                                {(!app.voiceOnly || app.supportsStandalone) && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleLaunchStandalone(app)}
                                    className="h-7 px-2.5 text-[11px] font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1 cursor-pointer"
                                  >
                                    <Play className="w-3 h-3" />
                                    <span>{t('Uji Coba')}</span>
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant={app.voiceOnly && !app.supportsStandalone ? 'default' : 'outline'}
                                  onClick={() => handleOpenSendToChannel(app)}
                                  className="h-7 px-2.5 text-[11px] font-medium cursor-pointer"
                                >
                                  <span>{app.voiceOnly ? t('Buka di Voice') : t('Kirim')}</span>
                                </Button>
                              </div>

                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                                    title={t('Menu Aksi')}
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-44">
                                  <DropdownMenuItem
                                    onClick={() => openEditModal(app)}
                                    className="gap-2 text-xs cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>{t('Edit Aplikasi')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem
                                    onClick={() => handleToggleVisibility(app.id)}
                                    className="gap-2 text-xs cursor-pointer"
                                  >
                                    {isPublic ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                                    <span>{isPublic ? t('Ubah ke Private') : t('Ubah ke Public')}</span>
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    onClick={() => handleDeleteCustomApp(app.id)}
                                    className="gap-2 text-xs text-destructive-text focus:text-destructive-text focus:bg-destructive/10 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                    <span>{t('Hapus')}</span>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </>
                          }
                        />
                      );
                    })}
                  </div>
                )}

                {filteredMyWebhooks.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <PageSectionHeader
                      icon={Bot}
                      title={t('Bot & Webhook Colony')}
                      count={filteredMyWebhooks.length}
                      description={t('Otomatis tersinkron dari seluruh Colony yang Anda buat')}
                    />
                    <div className={SURFACE_STYLES.CARD_GRID}>
                      {filteredMyWebhooks.map((wh) => (
                        <div
                          key={wh.id}
                          className="rounded-2xl border border-border/70 bg-card p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-primary/40 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="size-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 overflow-hidden">
                              {wh.avatarUrl ? (
                                <img src={wh.avatarUrl} alt={wh.name} className="w-full h-full object-cover" />
                              ) : (
                                <Webhook className="w-5 h-5 text-primary" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-sm font-bold text-foreground truncate">{wh.name}</h4>
                                <Badge
                                  variant="outline"
                                  className="text-[9px] font-semibold bg-success/15 text-success-text border-success/30"
                                >
                                  {t('Bot / Webhook')}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground flex-wrap">
                                <span className="font-medium text-foreground/80 truncate">{wh.colonyName || t('Colony')}</span>
                                <span>•</span>
                                <span className="truncate">#{wh.channelName || 'general'}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-border/50">
                            <div className="flex items-center gap-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  const fullUrl = wh.url.startsWith('http')
                                    ? wh.url
                                    : `${window.location.origin}${wh.url}`;
                                  navigator.clipboard.writeText(fullUrl);
                                  toast.success(t('URL Webhook berhasil disalin!'));
                                }}
                                className="h-7 px-2.5 text-[11px] font-medium gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                <span>{t('Salin URL')}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={async () => {
                                  const ok = await webhooksApi.sendTestWebhook(wh.url, {
                                    content: t('Halo dari **{{name}}** via Aplikasi Saya! 🚀', { name: wh.name }),
                                    username: wh.name,
                                    avatar_url: wh.avatarUrl || undefined,
                                  });
                                  if (ok) {
                                    toast.success(t('Pesan tes berhasil dikirim!'));
                                  } else {
                                    toast.error(t('Gagal mengirim tes webhook'));
                                  }
                                }}
                                className="h-7 px-2.5 text-[11px] font-medium gap-1 cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                                <span>{t('Tes')}</span>
                              </Button>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                const ok = await webhooksApi.deleteColonyWebhook(wh.colonyId, wh.id);
                                if (ok) {
                                  setMyColonyWebhooks((prev) => prev.filter((item) => item.id !== wh.id));
                                  toast.info(t('Webhook telah dihapus.'));
                                } else {
                                  toast.error(t('Gagal menghapus webhook'));
                                }
                              }}
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive-text cursor-pointer shrink-0"
                              title={t('Hapus Webhook')}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        ) : (
          /* Normal Explore Sections */
          filteredApps.length === 0 ? (
            <EmptyState
              icon={<Rocket className="w-8 h-8 stroke-[1.8] text-primary/80" />}
              title={t('Tidak Ada Aktivitas Ditemukan')}
              description={
                searchQuery
                  ? t('Tidak ada aktivitas yang cocok dengan "{{query}}". Coba kata kunci lain.', { query: searchQuery })
                  : t('Belum ada aktivitas yang tersedia di kategori ini.')
              }
              action={
                searchQuery ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setSearchQuery('')}
                    className="h-8 px-4 text-xs font-semibold cursor-pointer"
                  >
                    {t('Reset Pencarian')}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            visibleSections.map((section) => {
              const SectionIcon = section.icon;
              const sectionApps = filteredApps.filter((app) => app.category === section.id);

              if (sectionApps.length === 0) return null;

              return (
                <div key={section.id} className="space-y-3">
                  {/* Standardized Section Header */}
                  <PageSectionHeader
                    icon={SectionIcon}
                    title={t(section.title)}
                    count={sectionApps.length}
                    description={t(section.description)}
                  />

                  {/* Grid: 4 columns in desktop (xl:grid-cols-4), 2 in tablet and mobile (grid-cols-2) */}
                  <div className={SURFACE_STYLES.CARD_GRID}>
                    {sectionApps.map((app) => (
                      <ActivityCard
                        key={app.id}
                        app={app}
                        onOpenDetail={handleOpenDetail}
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )
        )}
        </div>
      </ScrollArea>

      <AppFormModal
        open={isCreateModalOpen}
        editingAppId={editingAppId}
        form={createForm}
        setForm={setCreateForm}
        isUploadingLogo={isUploadingLogo}
        isUploadingBanner={isUploadingBanner}
        onUploadAsset={handleUploadAsset}
        onSubmit={handleCreateApp}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingAppId(null);
        }}
      />

      {/* ── Modal Dialog: Pilih Tujuan Luncurkan (DM vs Server) ─────── */}
      <ActivityDestinationDialog
        open={isLaunchDialogOpen}
        onOpenChange={setIsLaunchDialogOpen}
        app={selectedAppForLaunch}
        colonies={colonies}
        channels={channels}
        members={members}
        onConfirmLaunch={handleConfirmLaunch}
        onLaunchStandalone={handleLaunchStandalone}
      />
    </div>
  );
}
