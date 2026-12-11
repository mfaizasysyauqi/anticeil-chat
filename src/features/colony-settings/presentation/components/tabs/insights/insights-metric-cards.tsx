import { Users, TrendingUp, CheckCircle, Sparkles, Eye } from 'lucide-react';
import { SettingsCard } from '@/shared/ui/settings-ui';
import type { ColonyInsights } from '@/features/chat/domain/entities/chat-types';

interface InsightsMetricCardsProps {
  overview: ColonyInsights['overview'];
  t: (key: string, params?: Record<string, any>) => string;
}

export function InsightsMetricCards({ overview, t }: InsightsMetricCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {/* 1. Communicators */}
      <SettingsCard padding="md" className="hover:border-primary/40 space-y-2 group">
        <div className="flex items-center justify-between">
          <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('Communicators')}
          </span>
          <div className="w-7 h-7 rounded-lg border border-border bg-transparent text-primary flex items-center justify-center">
            <Users className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-foreground">
            {overview.communicators}
          </span>
          <span className="text-xs font-semibold text-success flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" />
            {overview.communicatorsTrend}
          </span>
        </div>
        <p className="text-xss text-muted-foreground">
          {t('Anggota aktif mengirim pesan')}
        </p>
      </SettingsCard>

      {/* 2. New Member Retention */}
      <SettingsCard padding="md" className="hover:border-primary/40 space-y-2 group">
        <div className="flex items-center justify-between">
          <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('Member Retention')}
          </span>
          <div className="w-7 h-7 rounded-lg border border-border bg-transparent text-primary flex items-center justify-center">
            <CheckCircle className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-foreground">
            {overview.memberRetention}
          </span>
          <span className="text-xs font-semibold text-success flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" />
            {overview.memberRetentionTrend}
          </span>
        </div>
        <p className="text-xss text-muted-foreground">
          {t('Bertahan setelah minggu pertama')}
        </p>
      </SettingsCard>

      {/* 3. Welcome Screen Completion */}
      <SettingsCard padding="md" className="hover:border-primary/40 space-y-2 group">
        <div className="flex items-center justify-between">
          <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('Onboarding Flow')}
          </span>
          <div className="w-7 h-7 rounded-lg border border-border bg-transparent text-primary flex items-center justify-center">
            <Sparkles className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-foreground">
            {overview.welcomeCompletion}
          </span>
          <span className="text-xs font-semibold text-success flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" />
            {overview.welcomeCompletionTrend}
          </span>
        </div>
        <p className="text-xss text-muted-foreground">
          {t('Menyelesaikan alur onboarding')}
        </p>
      </SettingsCard>

      {/* 4. Announcement Views */}
      <SettingsCard padding="md" className="hover:border-primary/40 space-y-2 group">
        <div className="flex items-center justify-between">
          <span className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
            {t('Announcement Views')}
          </span>
          <div className="w-7 h-7 rounded-lg border border-border bg-transparent text-primary flex items-center justify-center">
            <Eye className="w-3.5 h-3.5" />
          </div>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-bold text-foreground">
            {overview.announcementViews}
          </span>
          <span className="text-xs font-semibold text-success flex items-center gap-0.5">
            <TrendingUp className="w-3 h-3" />
            {overview.announcementViewsTrend}
          </span>
        </div>
        <p className="text-xss text-muted-foreground">
          {t('Total tayangan saluran pengumuman')}
        </p>
      </SettingsCard>
    </div>
  );
}
