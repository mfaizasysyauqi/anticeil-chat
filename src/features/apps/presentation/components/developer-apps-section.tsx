import { Play, Plus, Lock, Globe, Trash2, Code2, Pencil, MoreVertical, Bot, Copy, Send, Webhook } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { Badge } from '@/shared/ui/badge';
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/shared/ui/dropdown-menu';
import { toast } from 'sonner';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { webhooksApi } from '@/features/webhooks/index';
import { ActivityCard } from '@/features/apps/presentation/components/activity-card';
import { useTranslation } from '@/core/i18n/index';
import type { VoiceAppDefinition } from '@/shared/contracts/voice/voice-activities';
import type { ColonyWebhook } from '@/features/webhooks/index';

export interface DeveloperAppsSectionProps {
  filteredApps: VoiceAppDefinition[];
  filteredMyWebhooks: ColonyWebhook[];
  isLoadingMyWebhooks: boolean;
  searchQuery: string;
  openCreateModal: () => void;
  openEditModal: (app: VoiceAppDefinition) => void;
  handleToggleVisibility: (appId: string) => void;
  handleDeleteCustomApp: (appId: string) => void;
  handleOpenDetail: (app: VoiceAppDefinition) => void;
  handleLaunchStandalone: (app: VoiceAppDefinition) => void;
  handleOpenSendToChannel: (app: VoiceAppDefinition) => void;
  setMyColonyWebhooks: React.Dispatch<React.SetStateAction<ColonyWebhook[]>>;
}

export function DeveloperAppsSection({
  filteredApps,
  filteredMyWebhooks,
  isLoadingMyWebhooks,
  searchQuery,
  openCreateModal,
  openEditModal,
  handleToggleVisibility,
  handleDeleteCustomApp,
  handleOpenDetail,
  handleLaunchStandalone,
  handleOpenSendToChannel,
  setMyColonyWebhooks,
}: DeveloperAppsSectionProps) {
  const { t } = useTranslation();
  return (
            <div className="space-y-6">
              {(filteredApps.length > 0 || filteredMyWebhooks.length > 0) && (
                <div className="flex items-center justify-between gap-3">
                  <PageSectionHeader
                    icon={Code2}
                    title={t('Aplikasi Saya')}
                    count={filteredApps.length}
                  />
                  <Button
                    size="sm"
                    onClick={openCreateModal}
                    className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold shrink-0 cursor-pointer h-8 text-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t('Buat Aplikasi Baru')}</span>
                  </Button>
                </div>
              )}

              {/* List or Empty State */}
              {filteredApps.length === 0 && filteredMyWebhooks.length === 0 && !isLoadingMyWebhooks ? (
                <EmptyState
                  icon={<Code2 className="w-8 h-8 stroke-[1.8] text-primary/80" />}
                  title={searchQuery ? t('Tidak Ada Aplikasi Cocok') : t('Belum Ada Aplikasi Kustom')}
                  description={
                    searchQuery
                      ? t('Tidak ada aplikasi yang cocok dengan "{{query}}".', { query: searchQuery })
                      : t('Bangun aplikasi interaktif, bot, atau integrasi webhook Anda menggunakan @anticeil/sdk dan jalankan langsung di Anticeil.')
                  }
                  action={
                    <Button
                      onClick={openCreateModal}
                      className="gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-semibold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t('Buat Aplikasi Pertama')}</span>
                    </Button>
                  }
                />
              ) : (
                <>
                  {filteredApps.length > 0 && (
                    <div className={SURFACE_STYLES.CARD_GRID}>
                      {filteredApps.map((app: any) => {
                        const isPublic = app.visibility === 'public';
                        return (
                          <ActivityCard
                            key={app.id}
                            app={app}
                            onOpenDetail={handleOpenDetail}
                            showStatusBadges
                            showLaunchUrl
                            footer={
                              <>
                                <div className="flex items-center gap-1">
                                  {(!app.voiceOnly || app.supportsStandalone) && (
                                    <Button
                                      size="sm"
                                      onClick={() => handleLaunchStandalone(app)}
                                      className="h-7 px-2.5 text-2xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground gap-1 cursor-pointer"
                                    >
                                      <Play className="w-3 h-3" />
                                      <span>{t('Uji Coba')}</span>
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant={app.voiceOnly && !app.supportsStandalone ? 'default' : 'outline'}
                                    onClick={() => handleOpenSendToChannel(app)}
                                    className="h-7 px-2.5 text-2xs font-medium cursor-pointer"
                                  >
                                    <span>{app.voiceOnly ? t('Buka di Voice') : t('Kirim')}</span>
                                  </Button>
                                </div>

                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                                      title={t('Menu Aksi')}
                                    >
                                      <MoreVertical className="w-4 h-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-44">
                                    <DropdownMenuItem
                                      onClick={() => openEditModal(app)}
                                      className="gap-2 text-xs cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                      <span>{t('Edit Aplikasi')}</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => handleToggleVisibility(app.id)}
                                      className="gap-2 text-xs cursor-pointer"
                                    >
                                      {isPublic ? <Lock className="w-3.5 h-3.5" /> : <Globe className="w-3.5 h-3.5" />}
                                      <span>{isPublic ? t('Ubah ke Private') : t('Ubah ke Public')}</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                      onClick={() => handleDeleteCustomApp(app.id)}
                                      className="gap-2 text-xs text-destructive-text focus:text-destructive-text focus:bg-destructive/10 cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                      <span>{t('Hapus')}</span>
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </>
                            }
                          />
                        );
                      })}
                    </div>
                  )}

                  {filteredMyWebhooks.length > 0 && (
                    <div className="space-y-3 pt-2">
                      <PageSectionHeader
                        icon={Bot}
                        title={t('Bot & Webhook Colony')}
                        count={filteredMyWebhooks.length}
                        description={t('Otomatis tersinkron dari seluruh Colony yang Anda buat')}
                      />
                      <div className={SURFACE_STYLES.CARD_GRID}>
                        {filteredMyWebhooks.map((wh) => (
                          <div
                            key={wh.id}
                            className="rounded-2xl border border-border/70 bg-card p-4 flex flex-col justify-between gap-3 shadow-xs hover:border-primary/40 transition-colors"
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="size-11 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0 overflow-hidden">
                                {wh.avatarUrl ? (
                                  <img src={wh.avatarUrl} alt={wh.name} className="w-full h-full object-cover" />
                                ) : (
                                  <Webhook className="w-5 h-5 text-primary" />
                                )}
                              </div>
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <h4 className="text-sm font-bold text-foreground truncate">{wh.name}</h4>
                                  <Badge
                                    variant="outline"
                                    className="text-[9px] font-semibold bg-success/15 text-success-text border-success/30"
                                  >
                                    {t('Bot / Webhook')}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-1.5 text-2xs text-muted-foreground flex-wrap">
                                  <span className="font-medium text-foreground/80 truncate">{wh.colonyName || t('Colony')}</span>
                                  <span>•</span>
                                  <span className="truncate">#{wh.channelName || 'general'}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-border/50">
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    const fullUrl = wh.url.startsWith('http')
                                      ? wh.url
                                      : `${window.location.origin}${wh.url}`;
                                    navigator.clipboard.writeText(fullUrl);
                                    toast.success(t('URL Webhook berhasil disalin!'));
                                  }}
                                  className="h-7 px-2.5 text-2xs font-medium gap-1 cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                  <span>{t('Salin URL')}</span>
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={async () => {
                                    const ok = await webhooksApi.sendTestWebhook(wh.url, {
                                      content: t('Halo dari **{{name}}** via Aplikasi Saya! 🚀', { name: wh.name }),
                                      username: wh.name,
                                      avatar_url: wh.avatarUrl || undefined,
                                    });
                                    if (ok) {
                                      toast.success(t('Pesan tes berhasil dikirim!'));
                                    } else {
                                      toast.error(t('Gagal mengirim tes webhook'));
                                    }
                                  }}
                                  className="h-7 px-2.5 text-2xs font-medium gap-1 cursor-pointer"
                                >
                                  <Send className="w-3 h-3" />
                                  <span>{t('Tes')}</span>
                                </Button>
                              </div>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={async () => {
                                  const ok = await webhooksApi.deleteColonyWebhook(wh.colonyId, wh.id);
                                  if (ok) {
                                    setMyColonyWebhooks((prev) => prev.filter((item) => item.id !== wh.id));
                                    toast.info(t('Webhook telah dihapus.'));
                                  } else {
                                    toast.error(t('Gagal menghapus webhook'));
                                  }
                                }}
                                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive-text cursor-pointer shrink-0"
                                title={t('Hapus Webhook')}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
  );
}
