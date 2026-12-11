import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { NotificationSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface NotificationsEmailSectionProps {
  emailCommunication: boolean;
  setEmailCommunication: (val: boolean) => void;
  emailSocial: boolean;
  setEmailSocial: (val: boolean) => void;
  emailAnnouncements: boolean;
  setEmailAnnouncements: (val: boolean) => void;
  emailTips: boolean;
  setEmailTips: (val: boolean) => void;
  emailRecommendations: boolean;
  setEmailRecommendations: (val: boolean) => void;
  updateNotify: (partial: Partial<NotificationSettings>) => void;
}

export function NotificationsEmailSection({
  emailCommunication,
  setEmailCommunication,
  emailSocial,
  setEmailSocial,
  emailAnnouncements,
  setEmailAnnouncements,
  emailTips,
  setEmailTips,
  emailRecommendations,
  setEmailRecommendations,
  updateNotify,
}: NotificationsEmailSectionProps) {
  const { t } = useTranslation();
  return (
            <div id="notifications-email" className="space-y-4 scroll-mt-4">
              <h2 className="text-xl font-bold text-foreground">
                {t('Email')}
              </h2>

              <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Communication Emails')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Receive emails for missed calls, messages, and message digests.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailCommunication}
                    onCheckedChange={(checked) => {
                      setEmailCommunication(checked);
                      updateNotify({ emailCommunication: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Social Emails')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Receive emails for friend requests, new friend suggestions, and events in your colony.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailSocial}
                    onCheckedChange={(checked) => {
                      setEmailSocial(checked);
                      updateNotify({ emailSocial: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Announcements and Update Emails')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Receive emails about product updates, our newest features, improvements and bug fixes.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailAnnouncements}
                    onCheckedChange={(checked) => {
                      setEmailAnnouncements(checked);
                      updateNotify({ emailAnnouncements: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Tip Emails')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Receive emails with helpful advice on how to use Anticeil and information on lesser known features.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailTips}
                    onCheckedChange={(checked) => {
                      setEmailTips(checked);
                      updateNotify({ emailTips: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-foreground">
                      {t('Recommendations Emails')}
                    </div>
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {t('Receive emails with recommended colonies and suggested events.')}
                    </div>
                  </div>
                  <Switch
                    checked={emailRecommendations}
                    onCheckedChange={(checked) => {
                      setEmailRecommendations(checked);
                      updateNotify({ emailRecommendations: checked });
                    }}
                  />
                </div>

                <div className="p-4 flex items-center justify-between gap-4 bg-muted/10">
                  <div className="text-xs font-semibold text-foreground">
                    {t('Unsubscribe from all marketing emails')}
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="h-8 text-xs font-semibold text-destructive hover:text-destructive hover:bg-destructive/10 border border-border cursor-pointer"
                    onClick={() => {
                      setEmailAnnouncements(false);
                      setEmailTips(false);
                      setEmailRecommendations(false);
                      updateNotify({
                        emailAnnouncements: false,
                        emailTips: false,
                        emailRecommendations: false,
                      });
                    }}
                  >
                    {t('Unsubscribe')}
                  </Button>
                </div>
              </div>
            </div>
  );
}
