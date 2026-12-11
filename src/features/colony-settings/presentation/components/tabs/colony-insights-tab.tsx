import { useState, useEffect, useMemo } from 'react';
import { ExternalLink, RefreshCw, Download, Flame, BarChart2 } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsCard,
  SettingsEmptyState,
  SettingsFilterGroup,
  SettingsPageHeader,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import type { Colony, ColonyChannel, ColonyInsights } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import { useTranslation } from '@/core/i18n/index';
import { InsightsMetricCards } from '@/features/colony-settings/presentation/components/tabs/insights/insights-metric-cards';
import { InsightsActivityChart } from '@/features/colony-settings/presentation/components/tabs/insights/insights-activity-chart';
import { InsightsHourlyChannels } from '@/features/colony-settings/presentation/components/tabs/insights/insights-hourly-channels';
import { InsightsDashboardDialog } from '@/features/colony-settings/presentation/components/tabs/insights/insights-dashboard-dialog';

interface ColonyInsightsTabProps {
  activeColony: Colony;
  channels?: ColonyChannel[];
  t: (key: string, params?: Record<string, any>) => string;
}

export type ServerInsightsTabProps = ColonyInsightsTabProps;

export function ColonyInsightsTab({
  activeColony,
  channels: _channels = [],
  t,
}: ColonyInsightsTabProps) {
  const { t: tx } = useTranslation();
  const [days, setDays] = useState<number>(30);
  const [insights, setInsights] = useState<ColonyInsights | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hoveredDay, setHoveredDay] = useState<{
    date: string;
    messages: number;
    activeMembers: number;
    voiceMinutes: number;
  } | null>(null);
  const [showDashboardModal, setShowDashboardModal] = useState<boolean>(false);

  const fetchInsights = async (targetDays: number, isManual = false) => {
    if (isManual) setRefreshing(true);
    else setLoading(true);

    try {
      const data = await colonyApi.getColonyInsights(activeColony.id, targetDays);
      setInsights(data);
    } catch (err) {
      console.warn('Failed to load colony insights:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchInsights(days);
  }, [activeColony.id, days]);

  const handleExportJson = () => {
    if (!insights) return;
    try {
      const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(insights, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `server-insights-${activeColony.name.toLowerCase().replace(/\s+/g, '-')}-${days}d.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      toast.success(t('Laporan Colony Insights berhasil diekspor (JSON)! 📁'));
    } catch {
      toast.error(t('Gagal mengekspor laporan.'));
    }
  };

  const handleExportCsv = () => {
    if (!insights) return;
    try {
      let csv = 'Date,Messages,Active Members,Voice Minutes\n';
      insights.dailyActivity.forEach((d) => {
        csv += `${d.date},${d.messages},${d.activeMembers},${d.voiceMinutes}\n`;
      });
      const dataStr = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', dataStr);
      downloadAnchor.setAttribute('download', `activity-${activeColony.name.toLowerCase().replace(/\s+/g, '-')}.csv`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      toast.success(t('Laporan aktivitas berhasil diekspor (CSV)! 📊'));
    } catch {
      toast.error(t('Gagal mengekspor laporan.'));
    }
  };

  const overview = useMemo(() => {
    return insights?.overview || {
      totalMembers: activeColony.membersCount || 0,
      communicators: 0,
      communicatorsTrend: '0%',
      memberRetention: '0%',
      memberRetentionTrend: '0%',
      welcomeCompletion: '0%',
      welcomeCompletionTrend: '0%',
      announcementViews: 0,
      announcementViewsTrend: '0%',
      engagementScore: 0,
    };
  }, [insights, activeColony.membersCount]);

  const hasAnalyticsData = useMemo(() => {
    if (!insights) return false;
    const hasDaily = Boolean(
      insights.dailyActivity &&
      insights.dailyActivity.length > 0 &&
      insights.dailyActivity.some((d) => d.messages > 0),
    );
    const hasCommunicators = Number(insights.overview?.communicators || 0) > 0;
    const hasAnnouncementViews = Number(insights.overview?.announcementViews || 0) > 0;
    const hasChannelBreakdown = Boolean(
      insights.channelBreakdown &&
      insights.channelBreakdown.length > 0 &&
      insights.channelBreakdown.some((c) => c.messageCount > 0),
    );
    return Boolean(hasDaily || hasCommunicators || hasAnnouncementViews || hasChannelBreakdown);
  }, [insights]);

  const dailyActivity = insights?.dailyActivity || [];
  const maxDailyMsgs = Math.max(...dailyActivity.map((d) => d.messages), 1);
  const avgDailyMsgs = dailyActivity.length > 0
    ? Math.round(dailyActivity.reduce((acc, c) => acc + c.messages, 0) / dailyActivity.length)
    : 0;

  const hourlyDistribution = insights?.hourlyDistribution || [];
  const maxHourlyCount = Math.max(...hourlyDistribution.map((h) => h.count), 1);

  return (
    <div className="space-y-6 w-full text-foreground">
      {/* ── Header ── */}
      <SettingsPageHeader
        title={t('Colony Insights & Member Analytics')}
        badge={
          <SettingsBadge tone="primary" className="uppercase tracking-wider font-bold">
            {t('Live Hub')}
          </SettingsBadge>
        }
        description={t(
          'Pantau keaktifan anggota, tren percakapan harian, saluran paling ramai, serta retensi komunitas secara realtime.'
        )}
        actions={
          <>
            <SettingsFilterGroup
              value={String(days)}
              onChange={(val) => setDays(Number(val))}
              options={[7, 14, 30].map((d) => ({
                value: String(d),
                label: `${d} ${t('Hari')}`,
              }))}
            />

            <SettingsButton
              variant="outline"
              size="icon"
              onClick={() => fetchInsights(days, true)}
              disabled={refreshing}
              title={t('Segarkan data')}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin text-primary')} />
            </SettingsButton>

            <SettingsButton
              variant="outline"
              size="sm"
              onClick={handleExportCsv}
              disabled={!hasAnalyticsData}
              className="hidden sm:inline-flex"
              title={t('Ekspor CSV')}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t('Ekspor')}</span>
            </SettingsButton>
          </>
        }
      />

      {loading ? (
        <SettingsCard padding="lg" className="p-16 text-center flex flex-col items-center justify-center space-y-3 animate-in fade-in-50">
          <RefreshCw className="w-8 h-8 animate-spin text-primary" />
          <p className="text-xs text-muted-foreground font-medium">
            {t('Memuat data analitik komunitas...')}
          </p>
        </SettingsCard>
      ) : !hasAnalyticsData ? (
        <SettingsEmptyState
          dashed={false}
          className="py-16 animate-in fade-in-50"
          icon={<BarChart2 className="w-6 h-6" />}
          title={t('Belum ada data analitik')}
          description={t(
            'Aktivitas percakapan, retensi anggota, dan statistik saluran akan muncul secara otomatis setelah anggota mulai berinteraksi di colony ini.',
          )}
          action={
            <SettingsButton
              variant="outline"
              size="sm"
              onClick={() => fetchInsights(days, true)}
              disabled={refreshing}
            >
              <RefreshCw className={cn('w-3.5 h-3.5', refreshing && 'animate-spin text-primary')} />
              {t('Segarkan Analitik')}
            </SettingsButton>
          }
        />
      ) : (
        <>
          <InsightsMetricCards overview={overview} t={t} />

          {/* ── Engagement Score Banner ── */}
          <SettingsCard
            tone="primary"
            padding="md"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl border border-primary/40 bg-transparent text-primary flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h4 className="text-sm font-bold text-foreground">
                    {t('Skor Keterlibatan Komunitas:')} {overview.engagementScore} / 100
                  </h4>
                  <SettingsBadge tone="success">
                    {overview.engagementScore >= 75 ? t('Sangat Aktif') : t('Berkembang')}
                  </SettingsBadge>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {t('Dihitung berdasarkan rasio partisipasi percakapan, durasi suara, dan penyelesaian panduan.')}
                </p>
              </div>
            </div>

            <SettingsButton
              variant="primary"
              size="sm"
              onClick={() => setShowDashboardModal(true)}
              className="px-4 shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t('Buka Dasbor Lengkap')}</span>
            </SettingsButton>
          </SettingsCard>

          <InsightsActivityChart
            t={t}
            tx={tx}
            dailyActivity={dailyActivity}
            maxDailyMsgs={maxDailyMsgs}
            avgDailyMsgs={avgDailyMsgs}
            days={days}
            hoveredDay={hoveredDay}
            setHoveredDay={setHoveredDay}
          />

          <InsightsHourlyChannels
            t={t}
            tx={tx}
            insights={insights}
            hourlyDistribution={hourlyDistribution}
            maxHourlyCount={maxHourlyCount}
          />
        </>
      )}

      <InsightsDashboardDialog
        t={t}
        tx={tx}
        open={showDashboardModal}
        onOpenChange={setShowDashboardModal}
        insights={insights}
        activeColonyName={activeColony.name}
        dailyActivity={dailyActivity}
        overview={overview}
        onExportJson={handleExportJson}
        onExportCsv={handleExportCsv}
      />
    </div>
  );
}

export const ServerInsightsTab = ColonyInsightsTab;
