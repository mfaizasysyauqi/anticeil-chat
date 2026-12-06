import { api } from '@/lib/api';
import { resolveCssVarHex } from '@/lib/color-utils';
import {
  ANTICEIL_APPS,
  type VoiceAppDefinition,
  YouTubeIcon,
  TradingViewIcon,
} from '@/features/voice/data/voice-activities';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import {
  Sparkles,
  Gamepad2,
  Tv,
  Palette,
  Crown,
  ScreenShare,
  Briefcase,
  Languages,
} from 'lucide-react';

const ICON_MAP: Record<string, any> = {
  YouTubeIcon,
  youtube: YouTubeIcon,
  'watch-together': YouTubeIcon,
  TradingViewIcon,
  tradingview: TradingViewIcon,
  Crown,
  chess: Crown,
  Palette,
  whiteboard: Palette,
  ScreenShare,
  screenshare: ScreenShare,
  AnticeilLogo,
  flow: AnticeilLogo,
  'anticeil-flow': AnticeilLogo,
  'atlas-copilot': Sparkles,
  Briefcase,
  'atlas-interview': Sparkles,
  Languages,
  'atlas-live-dub': Sparkles,
  Sparkles,
  Gamepad2,
  Tv,
};

function resolveAppIcon(appId: string, iconName?: string): any {
  const normalized =
    appId === 'atlas-interview' || appId === 'atlas-live-dub' ? 'atlas-copilot' : appId;
  if (iconName && ICON_MAP[iconName]) return ICON_MAP[iconName];
  if (ICON_MAP[normalized]) return ICON_MAP[normalized];
  const foundDef = ANTICEIL_APPS.find((d) => d.id === normalized);
  if (foundDef?.icon) return foundDef.icon;
  return Sparkles;
}

export const appsApi = {
  async getApps(): Promise<VoiceAppDefinition[]> {
    try {
      const res = await api.get<any[]>('/v1/community/activities/catalog');
      if (Array.isArray(res) && res.length > 0) {
        const filtered = res.filter(
          (item) => item && item.id !== 'atlas-interview' && item.id !== 'atlas-live-dub'
        );
        const mapped = filtered.map((item) => {
          const defaultApp = ANTICEIL_APPS.find((d) => d.id === item.id);
          const resolvedIcon = resolveAppIcon(item.id, item.iconName);

          return {
            ...(defaultApp || {}),
            ...item,
            id: item.id,
            title: item.title || defaultApp?.title || 'Community App',
            developer: item.developer || defaultApp?.developer || 'Pengembang Anticeil',
            category: item.category || defaultApp?.category || 'productivity',
            bannerGradient: item.bannerGradient || defaultApp?.bannerGradient || 'from-accent-indigo via-accent-purple to-tier-nectar',
            bannerImage: item.bannerImage !== undefined ? item.bannerImage : defaultApp?.bannerImage,
            iconBg: item.iconBg || defaultApp?.iconBg || 'bg-primary',
            iconColor: item.iconColor || defaultApp?.iconColor || 'text-primary-foreground',
            icon: resolvedIcon,
            tagline: item.tagline || defaultApp?.tagline || '',
            description: item.description || defaultApp?.description || '',
            accentColor: item.accentColor || defaultApp?.accentColor || resolveCssVarHex('--accent-indigo'),
            buttonClass: item.buttonClass || defaultApp?.buttonClass,
            serverCount: item.serverCount || defaultApp?.serverCount || '0 Colony',
            supportedLanguages: item.supportedLanguages || defaultApp?.supportedLanguages || ['Bahasa Indonesia', 'English (US)'],
            screenshots: item.screenshots || defaultApp?.screenshots || [],
            overviewLong: item.overviewLong || defaultApp?.overviewLong || item.description || defaultApp?.description,
            howToPlay: item.howToPlay || defaultApp?.howToPlay || '',
          };
        });
        const existingIds = new Set(mapped.map((m) => m.id));
        const missingBuiltins = ANTICEIL_APPS.filter((a) => !existingIds.has(a.id));
        return [...mapped, ...missingBuiltins];
      }
    } catch (err) {
      console.warn('[appsApi.getApps] Fallback to default catalog:', err);
    }
    return ANTICEIL_APPS;
  },

  async getAppById(appId: string): Promise<VoiceAppDefinition | null> {
    try {
      const item = await api.get<any>(`/v1/community/activities/catalog/${appId}`);
      if (item && item.id) {
        const defaultApp = ANTICEIL_APPS.find((d) => d.id === item.id);
        const hasResolvedIcon = Boolean(
          (item.iconName && ICON_MAP[item.iconName]) || ICON_MAP[item.id] || defaultApp?.icon
        );
        return {
          ...(defaultApp || {}),
          ...item,
          ...(hasResolvedIcon ? { icon: resolveAppIcon(item.id, item.iconName) } : {}),
        };
      }
    } catch {}
    return ANTICEIL_APPS.find((d) => d.id === appId) || null;
  },

  async registerApp(app: Partial<VoiceAppDefinition>): Promise<{ success: boolean; app?: any }> {
    try {
      const res = await api.post('/v1/community/activities/catalog', app);
      return { success: true, app: res };
    } catch {
      return { success: false };
    }
  },

  async updateApp(appId: string, updates: Partial<VoiceAppDefinition>): Promise<{ success: boolean; app?: any }> {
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
