import {
  SettingsPageHeader,
  SettingsButton,
  SettingsCard,
} from '@/shared/ui/settings-ui';

interface IntegrationsRootViewProps {
  webhooksCount: number;
  followedChannelsCount: number;
  onOpenWebhooks: () => void;
  onCreateOrOpenWebhooks: () => void;
  onOpenFollowedDialog: () => void;
  onLearnMore: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function IntegrationsRootView({
  webhooksCount,
  followedChannelsCount,
  onOpenWebhooks,
  onCreateOrOpenWebhooks,
  onOpenFollowedDialog,
  onLearnMore,
  t,
}: IntegrationsRootViewProps) {
  return (
    <div className="space-y-6">
      <SettingsPageHeader
        title={t('Integrations')}
        description={
          <>
            {t('Customize your colony with integrations. Manage webhooks and followed channels that post into this channel.')}{' '}
            <button
              type="button"
              onClick={onLearnMore}
              className="text-primary hover:underline font-medium inline cursor-pointer"
            >
              {t('Learn more about managing integrations.')}
            </button>
          </>
        }
      />

      <div className="h-px bg-border/60" />

      <div className="space-y-3">
        <SettingsCard
          interactive
          padding="md"
          onClick={onOpenWebhooks}
          className="flex items-center justify-between gap-4 group"
        >
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 text-muted-foreground group-hover:text-foreground transition-colors">
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
                <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                {t('Webhooks')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} webhooks', { count: webhooksCount })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="primary"
            onClick={(e) => {
              e.stopPropagation();
              onCreateOrOpenWebhooks();
            }}
            className="shrink-0"
          >
            {t('Create Webhook')}
          </SettingsButton>
        </SettingsCard>

        <SettingsCard padding="md" className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-border bg-transparent flex items-center justify-center shrink-0 text-muted-foreground">
              <svg
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" />
                <path d="M7 7h.01" />
                <path d="m17 7-6 6" />
                <path d="M12 7h5v5" />
              </svg>
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-foreground">
                {t('Channels Followed')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('{{count}} saluran', { count: followedChannelsCount })}
              </p>
            </div>
          </div>

          <SettingsButton
            variant="outline"
            onClick={onOpenFollowedDialog}
            className="shrink-0"
          >
            {followedChannelsCount > 0 ? t('Manage') : t('Follow Channel')}
          </SettingsButton>
        </SettingsCard>
      </div>
    </div>
  );
}
