import { Podcast, Calendar, Mic, ChevronRight } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { useTranslation } from '@/core/i18n/index';

export interface StageWaitingViewProps {
  userName: string;
  currentUser?: {
    imageUrl?: string | null;
  } | null;
  onStartStage: () => void;
  onOpenServerEvents?: () => void;
  onContinueWithoutStarting: () => void;
}

export function StageWaitingView({
  userName,
  currentUser,
  onStartStage,
  onOpenServerEvents,
  onContinueWithoutStarting,
}: StageWaitingViewProps) {
  const { t } = useTranslation();
  return (
    <div className="w-full max-w-md mx-auto flex flex-col items-center text-center space-y-6 my-auto animate-in fade-in-50 duration-200">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          {t('Waiting for the Stage to start')}
        </h1>
        <p className="text-sm text-muted-foreground mt-1.5">
          {t('What will you be talking about today?')}
        </p>
      </div>

      <div className="w-full space-y-2.5">
        <div
          onClick={onStartStage}
          className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Podcast className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                {t('Start the Stage')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('Pick a topic to start the conversation.')}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
        </div>

        <div
          onClick={() => {
            onOpenServerEvents?.();
          }}
          className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-warning/10 text-warning-text flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground group-hover:text-warning-text transition-colors">
                {t('Create Event')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t('Schedule a Stage for a future date.')}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
        </div>

        <div
          onClick={onContinueWithoutStarting}
          className="w-full p-4 rounded-2xl bg-card hover:bg-muted/40 border border-border flex items-center justify-between gap-4 cursor-pointer transition-all text-left group shadow-xs"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-success/10 text-success-text flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground group-hover:text-success-text transition-colors">
                {t('Continue without starting')}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("For mic checks. Start when you're ready.")}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/60 group-hover:text-foreground transition-colors shrink-0" />
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2">
        <CommunityAvatar
          name={userName}
          imageUrl={currentUser?.imageUrl}
          size={20}
        />
        <span>{t('{{name}} is currently waiting', { name: userName })}</span>
      </div>
    </div>
  );
}
