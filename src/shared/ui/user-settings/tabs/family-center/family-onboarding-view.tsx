import { Shield, Eye, QrCode, UserPlus, Server, MessageSquare, Phone, CreditCard, Gift, Flag, Clock, Coins, Settings, Wand2, BookOpen, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { useTranslation } from '@/core/i18n/index';

type FamilySubTab = 'activity' | 'family' | 'controls' | 'settings';

interface FamilyOnboardingViewProps {
  hasActiveFamily: boolean;
  showOnboardingGuide: boolean;
  setShowOnboardingGuide: (val: boolean) => void;
  setShowLearnMoreDialog: (val: boolean) => void;
  setShowReportModal: (val: boolean) => void;
  setActiveSubTab: (tab: FamilySubTab) => void;
}

export function FamilyOnboardingView({
  hasActiveFamily,
  showOnboardingGuide,
  setShowOnboardingGuide,
  setShowLearnMoreDialog,
  setShowReportModal,
  setActiveSubTab,
}: FamilyOnboardingViewProps) {
  const { t } = useTranslation();
  return (
            <div className="space-y-6 animate-in fade-in-50 duration-200">
              {hasActiveFamily && showOnboardingGuide && (
                <div className="flex items-center justify-between p-3 rounded-xl bg-primary/10 border border-primary/30 text-xs">
                  <span className="font-semibold text-foreground">
                    {t('Anda sedang melihat panduan privasi & kapabilitas Family Center.')}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="teal"
                    onClick={() => setShowOnboardingGuide(false)}
                    className="h-7 px-3 text-xs font-bold cursor-pointer"
                  >
                    {t('Kembali ke Ringkasan Aktivitas')}
                  </Button>
                </div>
              )}

              {/* Hero Onboarding Card */}
              <div className="p-6 rounded-2xl border border-border/80 bg-card flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xs">
                <div className="space-y-3 max-w-md z-10">
                  <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                    {t('Stay informed about how your teen is using Anticeil.')}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t(
                      'We built Family Center to provide you with more context on how your teen uses Anticeil so you can work together on building positive online behaviors.',
                    )}{' '}
                    <button
                      type="button"
                      onClick={() => setShowLearnMoreDialog(true)}
                      className="text-primary hover:underline cursor-pointer inline font-semibold"
                    >
                      {t('Learn more')}
                    </button>
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={() => setActiveSubTab('family')}
                      className="font-bold text-xs h-8 px-4 cursor-pointer shadow-xs"
                    >
                      {t('Get Started')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowReportModal(true)}
                      className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5"
                    >
                      <Flag className="size-3.5" />
                      <span>{t('Laporkan & Bagikan')}</span>
                    </Button>
                  </div>
                </div>

                <div className="relative shrink-0 flex items-center justify-center p-3">
                  <div className="size-28 rounded-2xl bg-gradient-to-br from-accent-indigo/20 via-primary/20 to-accent-teal/20 border border-primary/30 flex items-center justify-center text-4xl shadow-md relative">
                    <Wand2 className="size-12 text-primary" />
                    <BookOpen className="absolute -bottom-2 -right-2 size-5 drop-shadow-md" />
                    <Sparkles className="absolute -top-2 -left-2 size-4 drop-shadow-md" />
                  </div>
                </div>
              </div>

              {/* 3 Core Principle Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Shield className="size-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Messages stay private')}</h3>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t('You can see who your teen is talking to, while still respecting their privacy.')}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <Eye className="size-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Transparent sharing')}</h3>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t("You and your teen see the exact same information, so you're on the same page.")}
                  </p>
                </div>

                <div className="p-4 rounded-xl border border-border bg-card space-y-2 shadow-xs">
                  <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                    <QrCode className="size-4" />
                  </div>
                  <h3 className="text-xs font-bold text-foreground">{t('Easily connect')}</h3>
                  <p className="text-2xs text-muted-foreground leading-relaxed">
                    {t('Setup is as simple as using your phone to scan the QR code your teen shows you.')}
                  </p>
                </div>
              </div>

              {/* What connected guardians can see */}
              <div className="space-y-3 pt-2">
                <div>
                  <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                    {t('What connected guardians can see')}
                  </h3>
                  <p className="text-2xs text-muted-foreground leading-relaxed mt-1">
                    {t(
                      "Our goal is to help you stay informed about your teen's Anticeil activity so you can have meaningful conversations and support them as they navigate digital spaces. We provide insights into how your teen uses Anticeil, and your teen sees the same information, to encourage open dialogue. We allow you to see:",
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {[
                    { icon: UserPlus, title: t('New friends'), desc: t('New friends that your teen added or accepted') },
                    { icon: Server, title: t('Colonies joined or participated in'), desc: t('Includes colonies your teen has recently created, joined, sent messages in, or participated in a voice and video call') },
                    { icon: MessageSquare, title: t('Users messaged or called'), desc: t('This includes direct messages and group chats') },
                    { icon: Phone, title: t('Total time spent in voice or video'), desc: t('Minutes spent in calls across direct messages, group chats, and colonies') },
                    { icon: CreditCard, title: t('Total purchases'), desc: t('All purchases your teen made including Shop and subscriptions') },
                    { icon: Gift, title: t('Gifts received'), desc: t('All gifts your teen received in the last week, including who sent them and how much they spent') },
                    { icon: Flag, title: t('Reports shared by your teen'), desc: t("If they choose to share a report they filed, you'll be notified via email") },
                  ].map((row, idx) => (
                    <div key={idx} className="p-3.5 flex items-start gap-3">
                      <row.icon className="size-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-foreground">{row.title}</div>
                        <div className="text-2xs text-muted-foreground">{row.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* What guardians can manage */}
              <div className="space-y-3 pt-2">
                <div>
                  <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                    {t('What guardians can manage')}
                  </h3>
                  <p className="text-2xs text-muted-foreground leading-relaxed mt-1">
                    {t('Guardians can set up safeguards to give their teens the best experience on Anticeil while being safe.')}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {[
                    { icon: Clock, title: t('Screen Time Limits'), desc: t("Give your teen a break by choosing the hours and days when Anticeil won't be accessible.") },
                    { icon: Coins, title: t('Spending cap'), desc: t("Set a monthly budget for your teen's Anticeil purchases, including shop items, gifting, and more. Does not include subscriptions.") },
                    { icon: Settings, title: t('Teen Account Settings'), desc: t("You can manage certain settings for your teen's account that they can't edit on their own.") },
                  ].map((row, idx) => (
                    <div key={idx} className="p-3.5 flex items-start gap-3">
                      <row.icon className="size-4 text-muted-foreground mt-0.5 shrink-0" />
                      <div>
                        <div className="text-xs font-semibold text-foreground">{row.title}</div>
                        <div className="text-2xs text-muted-foreground">{row.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* What guardians will not see */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  {t('What guardians will not see')}
                </h3>
                <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-start gap-3.5 shadow-xs">
                  <div className="size-6 rounded-full bg-destructive/20 text-destructive-text flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                    ✕
                  </div>
                  <div>
                    <div className="text-xs font-bold text-destructive-text">{t('What your teen writes or says')}</div>
                    <div className="text-2xs text-muted-foreground mt-0.5">
                      {t("You will not see the contents of your teens' messages or calls.")}
                    </div>
                  </div>
                </div>
              </div>
            </div>
  );
}
