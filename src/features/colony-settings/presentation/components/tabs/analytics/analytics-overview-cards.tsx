import React from 'react';
import { Hash, MessageSquare, Users, Bot, RefreshCw } from 'lucide-react';
import {
  SettingsButton,
  SettingsCard,
  SettingsSectionTitle,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type {
  Colony,
  ColonyStats,
  ColonyChannel,
  ColonyMember,
} from '@/features/chat/domain/entities/chat-types';

export function AnalyticsOverviewCards({
  activeColony,
  serverStats,
  setServerStats,
  colonyChannels,
  members,
  t,
}: {
  activeColony: Colony;
  serverStats: ColonyStats | null;
  setServerStats: React.Dispatch<React.SetStateAction<ColonyStats | null>>;
  colonyChannels: ColonyChannel[];
  members: ColonyMember[];
  t: (key: string, params?: Record<string, any>) => string;
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <SettingsSectionTitle title={t('Overview & Community Health')} />
        <SettingsButton
          variant="ghost"
          size="xs"
          onClick={async () => {
            const stats = await colonyApi.getHubStats(activeColony.id);
            setServerStats(stats);
            toast.success(t('Data analitik diperbarui! 📊'));
          }}
          className="text-xs h-7 text-muted-foreground hover:text-foreground"
        >
          <RefreshCw className="w-3 h-3" /> {t('Segarkan')}
        </SettingsButton>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <SettingsCard padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-xss font-semibold text-muted-foreground">
              {t('Pesan')}
            </span>
            <MessageSquare className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-lg font-bold text-foreground mt-1">
            {serverStats?.totalMessages ?? 0}
          </p>
        </SettingsCard>

        <SettingsCard padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-xss font-semibold text-muted-foreground">
              {t('Saluran')}
            </span>
            <Hash className="w-3.5 h-3.5 text-success" />
          </div>
          <p className="text-lg font-bold text-foreground mt-1">
            {serverStats?.totalChannels ?? colonyChannels.length}
          </p>
        </SettingsCard>

        <SettingsCard padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-xss font-semibold text-muted-foreground">
              {t('Anggota')}
            </span>
            <Users className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-lg font-bold text-foreground mt-1">
            {serverStats?.totalMembers ?? members.length}
          </p>
        </SettingsCard>

        <SettingsCard padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-xss font-semibold text-muted-foreground">
              {t('Bot Webhook')}
            </span>
            <Bot className="w-3.5 h-3.5 text-primary" />
          </div>
          <p className="text-lg font-bold text-foreground mt-1">
            {serverStats?.totalBots ?? serverStats?.botMessages ?? 0}
          </p>
        </SettingsCard>
      </div>
    </div>
  );
}
