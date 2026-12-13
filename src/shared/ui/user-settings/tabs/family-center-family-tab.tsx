import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { type FamilyConnection, type FamilyPendingRequest } from '@/shared/api/user-settings/security-api';
import { QrCode, Plus, CheckCircle2, X, Wand2, Coffee, KeyRound } from 'lucide-react';
import { Button } from '@/shared/ui/button';

export interface FamilyCenterFamilyTabProps {
  activeSubTab: 'activity' | 'family' | 'controls' | 'settings';
  setActiveSubTab: Dispatch<SetStateAction<'activity' | 'family' | 'controls' | 'settings'>>;
  guardians: FamilyConnection[];
  teens: FamilyConnection[];
  pendingIncoming: FamilyPendingRequest[];
  pendingOutgoing: FamilyPendingRequest[];
  handleRespondRequest: (linkId: string, action: 'accept' | 'decline' | 'cancel') => Promise<unknown> | unknown;
  setConfirmDisconnectTarget: Dispatch<SetStateAction<FamilyConnection | null>>;
  setConnectRole: Dispatch<SetStateAction<'teen' | 'guardian'>>;
  setSelectedActivityMemberId: Dispatch<SetStateAction<string>>;
  setSelectedControlTeenId: Dispatch<SetStateAction<string>>;
  setShowConnectModal: Dispatch<SetStateAction<boolean>>;
  setShowQrModal: Dispatch<SetStateAction<boolean>>;
}

export function FamilyCenterFamilyTab({
  activeSubTab,
  setActiveSubTab,
  guardians,
  teens,
  pendingIncoming,
  pendingOutgoing,
  handleRespondRequest,
  setConfirmDisconnectTarget,
  setConnectRole,
  setSelectedActivityMemberId,
  setSelectedControlTeenId,
  setShowConnectModal,
  setShowQrModal,
}: FamilyCenterFamilyTabProps) {
  const { t, locale } = useTranslation();
  return (
    <>
        {/* ── TAB 2: MY FAMILY ── */}
        {activeSubTab === 'family' && (
          <div className="space-y-6 animate-in fade-in-50 duration-200">
            {/* Pending Mutual Consent Requests */}
            {(pendingIncoming.length > 0 || pendingOutgoing.length > 0) && (
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  {t('Permintaan Koneksi Menunggu Persetujuan')}
                </h3>
                <div className="rounded-xl border border-primary/30 bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {pendingIncoming.map((req) => (
                    <div key={req.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-foreground">{req.name}</div>
                        <div className="text-2xs text-muted-foreground">
                          {req.requestedRole === 'guardian'
                            ? t('Ingin terhubung sebagai Wali Family Center akun Anda.')
                            : t('Mengundang Anda terhubung sebagai akun Remaja mereka.')}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          type="button"
                          size="sm"
                          variant="teal"
                          onClick={() => void handleRespondRequest(req.id, 'accept')}
                          className="h-7 px-3 text-xs font-bold cursor-pointer gap-1"
                        >
                          <CheckCircle2 className="size-3.5" />
                          <span>{t('Terima')}</span>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => void handleRespondRequest(req.id, 'decline')}
                          className="h-7 px-3 text-xs font-semibold text-destructive cursor-pointer gap-1"
                        >
                          <X className="size-3.5" />
                          <span>{t('Tolak')}</span>
                        </Button>
                      </div>
                    </div>
                  ))}

                  {pendingOutgoing.map((req) => (
                    <div key={req.id} className="p-3.5 flex items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-foreground">{req.name}</div>
                        <div className="text-2xs text-muted-foreground">
                          {t('Menunggu persetujuan dari {{name}}...', { name: req.name })}
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRespondRequest(req.id, 'cancel')}
                        className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                      >
                        {t('Batalkan')}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Setup Card */}
            <div className="p-6 rounded-2xl border border-border/80 bg-card flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-xs">
              <div className="space-y-3 max-w-md z-10">
                <h2 className="text-base sm:text-lg font-bold text-foreground leading-snug">
                  {t('Download the Anticeil app to connect with your teens!')}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t(
                    "In order to connect with your teen, you'll need to download the Anticeil app on your phone. You can then complete setup by going to Family Center in user settings. After connecting, you will see high-level information about your teen's activity on Anticeil.",
                  )}
                </p>

                <div className="space-y-3 pt-1">
                  {[
                    {
                      n: 1,
                      title: t('Ask your teen for their QR code'),
                      desc: t('Your teen can find this by going to Family Center in user settings and clicking My Family.'),
                    },
                    {
                      n: 2,
                      title: t('Scan the QR code with your Anticeil app'),
                      desc: t('This will send a connection request to your teen, like magic!'),
                    },
                    {
                      n: 3,
                      title: t('Have your teen accept the connection request'),
                      desc: t("Once they give consent for you to view their activity data, you're good to go."),
                    },
                  ].map((step) => (
                    <div key={step.n} className="flex items-start gap-3">
                      <span className="size-5 rounded-full bg-primary/20 text-primary font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {step.n}
                      </span>
                      <div>
                        <div className="text-xs font-bold text-foreground">{step.title}</div>
                        <div className="text-2xs text-muted-foreground">{step.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3">
                  <Button
                    size="sm"
                    variant="teal"
                    onClick={() => setShowQrModal(true)}
                    className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5 shadow-xs"
                  >
                    <QrCode className="size-3.5" />
                    <span>{t('Tampilkan QR Code Pairing')}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setConnectRole('teen');
                      setShowConnectModal(true);
                    }}
                    className="text-xs h-8 px-3 font-semibold cursor-pointer gap-1.5"
                  >
                    <Plus className="size-3.5" />
                    <span>{t('Hubungkan Keluarga')}</span>
                  </Button>
                </div>
              </div>

              <div className="relative shrink-0 flex items-center justify-center p-3">
                <div className="size-28 rounded-2xl bg-gradient-to-br from-accent-purple/20 via-primary/20 to-accent-pink/20 border border-primary/30 flex items-center justify-center text-4xl shadow-md relative">
                  <Wand2 className="size-12 text-primary" />
                  <Coffee className="absolute -top-2 -right-2 size-5 drop-shadow-md" />
                  <KeyRound className="absolute -bottom-2 -left-2 size-4 drop-shadow-md" />
                </div>
              </div>
            </div>

            {/* Connected Teens (Guardian Role) */}
            <div className="space-y-3 pt-2">
              <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                {t('CONNECTED TEENS')} — {teens.length} {t('OF 8')}
              </h3>

              {teens.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted-foreground bg-card border border-border/70 rounded-xl">
                  {t('Belum ada akun remaja yang terhubung sebagai anak pengawasan Anda.')}
                </div>
              ) : (
                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {teens.map((teen) => {
                    const targetId = teen.targetUserId || teen.id;
                    return (
                      <div key={teen.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="size-9 rounded-full bg-primary/10 border border-primary/30 flex items-center justify-center text-xs font-bold text-primary overflow-hidden shrink-0">
                            {teen.avatarUrl ? (
                              <img src={teen.avatarUrl} alt={teen.name} className="w-full h-full object-cover" />
                            ) : (
                              <span>{teen.name.replace('@', '').slice(0, 2).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-foreground truncate">{teen.name}</div>
                            <div className="text-2xs text-muted-foreground">
                              {t('Terhubung sejak {{date}}', { date: teen.pairedAt })}
                            </div>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {teen.screenTime?.enabled && (
                                <span className="text-xss px-1.5 py-0.5 rounded bg-primary/10 text-primary font-semibold">
                                  {t('Waktu Layar')} ({teen.screenTime.dailyLimitMinutes}{t('m')})
                                </span>
                              )}
                              {teen.spendingCap?.enabled && (
                                <span className="text-xss px-1.5 py-0.5 rounded bg-warning/15 text-warning-text font-semibold">
                                  {t('Batas')} Rp {teen.spendingCap.monthlyCapIdr.toLocaleString(locale === 'en' ? 'en-US' : 'id-ID')}
                                </span>
                              )}
                              {teen.safeguards?.lockSensitiveFilters && (
                                <span className="text-xss px-1.5 py-0.5 rounded bg-success/15 text-success-text font-semibold">
                                  {t('Filter Terkunci')}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedActivityMemberId(targetId);
                              setActiveSubTab('activity');
                            }}
                            className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                          >
                            {t('Aktivitas')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedControlTeenId(targetId);
                              setActiveSubTab('controls');
                            }}
                            className="h-7 px-2.5 text-xs font-semibold cursor-pointer"
                          >
                            {t('Kontrol')}
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmDisconnectTarget(teen)}
                            className="text-xs h-7 text-destructive hover:bg-destructive/10 cursor-pointer"
                          >
                            {t('Putuskan')}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Connected Guardians (When user is supervised Teen) */}
            {guardians.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  {t('WALI / ORANG TUA TERHUBUNG')} — {guardians.length}
                </h3>
                <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
                  {guardians.map((g) => (
                    <div key={g.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="size-9 rounded-full bg-success/15 border border-success/30 flex items-center justify-center text-xs font-bold text-success-text shrink-0">
                          {g.name.replace('@', '').slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-foreground">{g.name}</div>
                          <div className="text-2xs text-muted-foreground">
                            {t('Terhubung sebagai Wali sejak {{date}}', { date: g.pairedAt })}
                          </div>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmDisconnectTarget(g)}
                        className="text-xs h-7 text-destructive hover:bg-destructive/10 cursor-pointer"
                      >
                        {t('Putuskan')}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
    </>
  );
}
