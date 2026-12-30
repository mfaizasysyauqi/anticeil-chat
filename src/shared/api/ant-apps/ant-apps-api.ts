import { api } from '@/core/network/api';
import { resolveCssVarHex } from '@/shared/utils/color';
import {
  getAntApp,
  ANT_APPS,
} from '@/shared/contracts/ant-apps/ant-apps-registry';
import {
  type AntAppDefinition,
  YouTubeIcon,
} from '@/shared/contracts/voice/voice-ant-apps';
import { AnticeilLogo } from '@/shared/ui/anticeil-logo';
import {
  Sparkles,
  Gamepad2,
  Tv,
  Palette,
  Crown,
  ScreenShare,
  Briefcase,
  Languages,
  Clapperboard,
  Workflow,
} from 'lucide-react';

const ICON_MAP: Record<string, any> = {
  YouTubeIcon,
  youtube: YouTubeIcon,
  'watch-together': YouTubeIcon,
  Crown,
  'gilded-chess': Crown,
  Palette,
  whiteboard: Palette,
  ScreenShare,
  screenshare: ScreenShare,
  AnticeilLogo,
  flow: Workflow,
  'anticeil-flow': Workflow,
  'interview-copilot': Sparkles,
  Briefcase,
  'atlas-interview': Sparkles,
  Languages,
  'live-dub': Languages,
  'atlas-live-dub': Sparkles,
  Sparkles,
  Gamepad2,
  Tv,
  Clapperboard,
  'anticeil-studio': Clapperboard,
};

function resolveAppIcon(appId: string, iconName?: string): any {
  const normalized =
    appId === 'atlas-interview'
      ? 'interview-copilot'
      : appId === 'atlas-live-dub'
        ? 'live-dub'
        : appId;
  if (iconName && ICON_MAP[iconName]) return ICON_MAP[iconName];
  if (ICON_MAP[normalized]) return ICON_MAP[normalized];
  const foundDef = getAntApp(normalized);
  if (foundDef?.icon) return foundDef.icon;
  return Sparkles;
}

const APP_BASE_PATH = import.meta.env.BASE_URL.replace(/\/+$/, '');

function resolveAppAssetUrl(url?: string): string | undefined {
  if (!url || !APP_BASE_PATH || !url.startsWith('/images/')) return url;
  return `${APP_BASE_PATH}${url}`;
}

export const antAppsApi = {
  async getApps(): Promise<AntAppDefinition[]> {
    try {
      const res = await api.get<any[]>('/v1/community/activities/catalog');
      if (Array.isArray(res) && res.length > 0) {
        const filtered = res.filter(
          (item) => item && item.id !== 'atlas-interview' && item.id !== 'atlas-live-dub'
        );
        const mapped = filtered.map((item) => {
          const defaultApp = getAntApp(item.id);
          const resolvedIcon = resolveAppIcon(item.id, item.iconName);
          const rawBanner = item.bannerImage || defaultApp?.bannerImage;
          const rawLogo = item.logoUrl || defaultApp?.logoUrl;
          const rawScreenshots: string[] =
            Array.isArray(item.screenshots) && item.screenshots.length > 0
              ? item.screenshots
              : defaultApp?.screenshots || [];

          return {
            ...(defaultApp || {}),
            ...item,
            id: item.id,
            title: item.title || defaultApp?.title || 'Community App',
            developer: item.developer || defaultApp?.developer || 'Pengembang Anticeil',
            category: item.category || defaultApp?.category || 'productivity',
            bannerGradient: item.bannerGradient || defaultApp?.bannerGradient || 'from-primary to-surface-elevated',
            bannerImage: resolveAppAssetUrl(rawBanner),
            logoUrl: resolveAppAssetUrl(rawLogo),
            iconBg: item.iconBg || defaultApp?.iconBg || 'bg-primary',
            iconColor: item.iconColor || defaultApp?.iconColor || 'text-primary-foreground',
            icon: resolvedIcon,
            tagline: item.tagline || defaultApp?.tagline || '',
            description: item.description || defaultApp?.description || '',
            accentColor: item.accentColor || defaultApp?.accentColor || resolveCssVarHex('--accent-indigo'),
            buttonClass: item.buttonClass || defaultApp?.buttonClass,
            serverCount: item.serverCount || defaultApp?.serverCount || '0 Colony',
            supportedLanguages: item.supportedLanguages || defaultApp?.supportedLanguages || ['Bahasa Indonesia', 'English (US)'],
            screenshots: Array.isArray(rawScreenshots) ? rawScreenshots.map((s) => resolveAppAssetUrl(s) || s) : [],
            overviewLong: item.overviewLong || defaultApp?.overviewLong || item.description || defaultApp?.description,
            howToPlay: item.howToPlay || defaultApp?.howToPlay || '',
          };
        });
        const existingIds = new Set(mapped.map((m) => m.id));
        const missingBuiltins = ANT_APPS.filter((a) => !existingIds.has(a.id));
        return [...mapped, ...missingBuiltins];
      }
    } catch (err) {
      console.warn('[antAppsApi.getApps] Fallback to default catalog:', err);
    }
    return [...ANT_APPS];
  },

  async getAppById(appId: string): Promise<AntAppDefinition | null> {
    try {
      const item = await api.get<any>(`/v1/community/activities/catalog/${appId}`);
      if (item && item.id) {
        const defaultApp = getAntApp(item.id);
        const hasResolvedIcon = Boolean(
          (item.iconName && ICON_MAP[item.iconName]) || ICON_MAP[item.id] || defaultApp?.icon
        );
        const rawBanner = item.bannerImage || defaultApp?.bannerImage;
        const rawLogo = item.logoUrl || defaultApp?.logoUrl;
        const rawScreenshots: string[] =
          Array.isArray(item.screenshots) && item.screenshots.length > 0
            ? item.screenshots
            : defaultApp?.screenshots || [];
        return {
          ...(defaultApp || {}),
          ...item,
          bannerImage: resolveAppAssetUrl(rawBanner),
          logoUrl: resolveAppAssetUrl(rawLogo),
          screenshots: Array.isArray(rawScreenshots) ? rawScreenshots.map((s) => resolveAppAssetUrl(s) || s) : [],
          ...(hasResolvedIcon ? { icon: resolveAppIcon(item.id, item.iconName) } : {}),
        };
      }
    } catch {}
    return getAntApp(appId) || null;
  },

  async registerApp(app: Partial<AntAppDefinition>): Promise<{ success: boolean; app?: any }> {
    try {
      const res = await api.post('/v1/community/activities/catalog', app);
      return { success: true, app: res };
    } catch {
      return { success: false };
    }
  },

  async updateApp(appId: string, updates: Partial<AntAppDefinition>): Promise<{ success: boolean; app?: any }> {
    try {
      const userEmail = (() => {
        try {
          return JSON.parse(localStorage.getItem('currentUser') || '{}')?.email;
        } catch {
          return '';
        }
      })();
      const res = await api.put(`/v1/community/activities/catalog/${appId}`, {
        ...updates,
        userEmail,
      });
      return { success: true, app: res };
    } catch {
      return { success: false };
    }
  },

  async deleteApp(appId: string): Promise<{ success: boolean }> {
    try {
      await api.delete(`/v1/community/activities/catalog/${appId}`);
      return { success: true };
    } catch {
      return { success: false };
    }
  },
};
