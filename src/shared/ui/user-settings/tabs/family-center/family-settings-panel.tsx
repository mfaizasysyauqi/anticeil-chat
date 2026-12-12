import { Mail } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';

interface FamilySettingsPanelProps {
  enableFamilyTab: boolean;
  handleToggleFamilyTab: (val: boolean) => Promise<void>;
  receiveSummaryEmails: boolean;
  handleToggleEmails: (val: boolean) => Promise<void>;
  lastDigestSentAt: string | null;
  isSendingDigest: boolean;
  handleSendWeeklyDigest: () => Promise<void>;
}

export function FamilySettingsPanel({
  enableFamilyTab,
  handleToggleFamilyTab,
  receiveSummaryEmails,
  handleToggleEmails,
  lastDigestSentAt,
  isSendingDigest,
  handleSendWeeklyDigest,
}: FamilySettingsPanelProps) {
  const { t } = useTranslation();
  return (
        <div className="space-y-6 animate-in fade-in-50 duration-200">
          <div>
            <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
              {t('General Settings')}
            </h3>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
              <div className="space-y-0.5 max-w-lg">
                <div className="text-xs font-semibold text-foreground">{t('Enable Family Center tab')}</div>
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  {t(
                    'This will show you the Family Center tab. Here you can pair with your family members to create a safe, yet privacy conscious environment for your family!',
                  )}
                </p>
              </div>
              <Switch checked={enableFamilyTab} onCheckedChange={handleToggleFamilyTab} />
            </div>

            <div className="flex items-center justify-between gap-4 py-2 border-b border-border/50">
              <div className="space-y-0.5 max-w-lg">
                <div className="text-xs font-semibold text-foreground">{t('Receive Activity Summary emails')}</div>
                <p className="text-2xs text-muted-foreground leading-relaxed">
                  {t(
                    "You will receive a weekly email summarizing your teen(s)' recent activity. We recommend keeping this setting on.",
                  )}
                </p>
                {lastDigestSentAt && (
                  <p className="text-xss text-muted-foreground/80">
                    {t('Ringkasan terakhir dibuat')}:{' '}
                    {new Date(lastDigestSentAt).toLocaleString('id-ID')}
                  </p>
                )}
              </div>
              <Switch checked={receiveSummaryEmails} onCheckedChange={handleToggleEmails} />
            </div>

            <div className="p-4 rounded-xl border border-border bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-primary" />
                  <span>{t('Ringkasan Aktivitas Mingguan Wali')}</span>
                </div>
                <p className="text-2xs text-muted-foreground">
                  {t('Lihat pratinjau atau kirim ringkasan 7 hari terakhir dari seluruh akun remaja yang terhubung.')}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isSendingDigest || !receiveSummaryEmails}
                onClick={handleSendWeeklyDigest}
                className="h-8 px-3 text-xs font-semibold cursor-pointer gap-1.5 shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{isSendingDigest ? t('Memproses...') : t('Kirim & Pratinjau Ringkasan')}</span>
              </Button>
            </div>
          </div>
        </div>
  );
}
