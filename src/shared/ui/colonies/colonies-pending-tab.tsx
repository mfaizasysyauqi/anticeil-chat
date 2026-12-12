import { Inbox, Users, Check, X } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { EmptyState } from '@/shared/ui/empty';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { formatUsername } from '@/shared/utils';
import type { ColoniesViewModel } from '@/shared/hooks/colonies/use-colonies-view';

export interface ColoniesPendingTabProps {
  model: ColoniesViewModel;
}

export function ColoniesPendingTab({ model }: ColoniesPendingTabProps) {
  const {
    t,
    filteredPendingInvites,
    handleAcceptInvitation,
    handleRejectInvitation,
  } = model;

  return (
    <div className="space-y-3 w-full">
      <PageSectionHeader
        icon={Inbox}
        title={t('Undangan Colony Tertunda')}
        count={filteredPendingInvites.length}
      />

      {filteredPendingInvites.length === 0 ? (
        <EmptyState
          icon={<Inbox className="w-8 h-8 stroke-[1.8] text-primary/80" />}
          title={t('Tidak Ada Undangan Tertunda')}
          description={t(
            'Saat seseorang mengajak Anda untuk bergabung ke colony komunitas mereka, undangannya akan muncul di sini.'
          )}
        />
      ) : (
        <div className={SURFACE_STYLES.CARD_GRID}>
          {filteredPendingInvites.map((inv) => (
            <div
              key={inv.id}
              className="p-4 rounded-xl border border-border bg-card hover:border-primary/40 transition-all flex flex-col justify-between gap-3 shadow-xs group"
            >
              <div className="flex items-start gap-3">
                <div className="size-12 rounded-[14px] bg-sidebar-accent border border-border flex items-center justify-center shrink-0 overflow-hidden shadow-2xs font-bold text-base text-foreground group-hover:scale-105 transition-transform">
                  {inv.colonyIconUrl ? (
                    <img src={inv.colonyIconUrl} alt={(inv.colonyName || inv.serverName || t('Colony'))} className="w-full h-full object-cover" />
                  ) : (
                    (inv.colonyName || inv.serverName || t('Colony')).charAt(0).toUpperCase()
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-foreground truncate">{(inv.colonyName || inv.serverName || t('Colony'))}</h3>
                    <span className="text-xss font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0">
                      {t('Undangan Masuk')}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 leading-relaxed">
                    {inv.colonyDescription || t('Komunitas Anticeil untuk kolaborasi dan obrolan santai.')}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2 text-2xs text-muted-foreground">
                    {inv.inviterAvatar && (
                      <img src={inv.inviterAvatar} alt={inv.inviterName} className="w-4 h-4 rounded-full object-cover" />
                    )}
                    <span>
                      {t('Diundang oleh')} <strong className="text-foreground">{inv.inviterName}</strong>
                      {(inv.inviterUsername || inv.inviterName || "") ? ` (${formatUsername(inv.inviterUsername || inv.inviterName)})` : ''}
                      {inv.createdAt ? ` • ${inv.createdAt}` : ''}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-border/50 flex items-center justify-between">
                <span className="text-2xs text-muted-foreground flex items-center gap-1.5 font-medium">
                  <Users className="w-3 h-3" />
                  <span>
                    {inv.membersCount
                      ? t('{{count}} Anggota', { count: inv.membersCount.toLocaleString() })
                      : t('Komunitas Aktif')}
                  </span>
                </span>

                <div className="flex items-center gap-2 shrink-0">
                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => handleAcceptInvitation(inv)}
                        className="size-9 rounded-full bg-success/10 hover:bg-success-solid text-success-text hover:text-success-foreground flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                      {t('Gabung Colony')}
                    </TooltipContent>
                  </Tooltip>

                  <Tooltip delayDuration={150}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => handleRejectInvitation(inv)}
                        className="size-9 rounded-full bg-destructive/10 hover:bg-destructive-solid text-destructive-text hover:text-destructive-foreground flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" sideOffset={4} className="font-semibold text-xs">
                      {t('Tolak')}
                    </TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
