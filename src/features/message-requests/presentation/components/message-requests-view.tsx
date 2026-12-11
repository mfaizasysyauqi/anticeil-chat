import { useState } from 'react';
import { Mail, Check, X } from 'lucide-react';
import { SidebarNavToggle } from '@/shared/ui/sidebar-nav-toggle';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn, formatUsername } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import { useTranslation } from '@/core/i18n/index';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { MessageRequestItem, MessageRequestsTab } from '@/features/message-requests/domain/entities/index';
import { MessageRequestsEmptyState } from '@/features/message-requests/presentation/components/message-requests-empty-state';

interface MessageRequestsViewProps {
  requests: MessageRequestItem[];
  onAccept: (item: MessageRequestItem) => void;
  onIgnore: (item: MessageRequestItem) => void;
  onReportSpam: (item: MessageRequestItem) => void;
  onOpenSidebar?: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

export function MessageRequestsView({
  requests,
  onAccept,
  onIgnore,
  onReportSpam,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: MessageRequestsViewProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<MessageRequestsTab>('requests');

  const pendingRequests = requests.filter((r) => !r.isSpam);
  const nonContactRequests = requests.filter((r) => !r.isSpam && (!r.isContact || r.mutualServers === 0));
  const spamRequests = requests.filter((r) => r.isSpam);

  const tabs = [
    {
      id: 'requests' as const,
      label: t('Semua'),
      count: pendingRequests.length,
      headerTitle: t('Semua Permintaan Tertunda'),
    },
    {
      id: 'non_contacts' as const,
      label: t('Luar Kontak'),
      count: nonContactRequests.length,
      headerTitle: t('Permintaan dari Luar Kontak'),
    },
    {
      id: 'spam' as const,
      label: t('Spam'),
      count: spamRequests.length,
      headerTitle: t('Spam'),
    },
  ];

  const currentTabConfig = tabs.find((t) => t.id === activeTab) || tabs[0];

  const currentList =
    activeTab === 'requests'
      ? pendingRequests
      : activeTab === 'non_contacts'
      ? nonContactRequests
      : spamRequests;

  return (
    <div className="flex flex-col flex-1 h-full min-h-0 min-w-0 bg-background overflow-hidden select-none">
      {/* Top Header Bar: Discord Style Message Requests */}
      <div
        className={cn(
          'sticky top-0 z-20 h-12 border-b border-sidebar-border flex items-center justify-between shrink-0 bg-background overflow-hidden',
          horizontalPadding
        )}
      >
        <SidebarNavToggle onClick={onOpenSidebar} />

        {/* Tab Filter Pills: Requests & Spam */}
        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'px-3 py-1 rounded-[4px] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 shrink-0',
                activeTab === tab.id
                  ? 'bg-accent text-accent-foreground shadow-2xs font-bold'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <span>{tab.label}</span>
              {tab.count > 0 && (
                <span className="text-xss text-muted-foreground/80">({tab.count})</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, verticalPadding)}>
        {/* Section Header Count */}
        <PageSectionHeader
          icon={Mail}
          title={currentTabConfig.headerTitle}
          count={currentTabConfig.count}
          className="mb-3"
        />

        {/* Requests List */}
        {currentList.length === 0 ? (
          <MessageRequestsEmptyState activeTab={activeTab} />
        ) : (
          <div className="divide-y divide-border/40 border border-border/40 rounded-lg overflow-hidden bg-card/40">
            {currentList.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-3.5 hover:bg-accent/30 transition-colors group"
              >
                {/* Left Profile Info */}
                <div className="flex items-center gap-3.5 min-w-0 pr-4">
                  <CommunityAvatar
                    imageUrl={item.avatar}
                    name={item.name}
                    className="w-10 h-10 shrink-0 border border-border/50 rounded-full"
                  />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <DisplayNameText
                        name={item.name}
                        userId={item.userId}
                        className="text-sm font-bold text-foreground truncate"
                      />
                      {item.username && (
                        <span className="text-xs text-muted-foreground truncate">
                          {formatUsername(item.username)}
                        </span>
                      )}
                      {(!item.isContact || item.mutualServers === 0) && (
                        <span className="text-xss font-semibold px-1.5 py-0.5 rounded bg-warning/10 text-warning-text border border-warning/20">
                          {t('Luar Kontak')}
                        </span>
                      )}
                      <span className="text-2xs text-muted-foreground/60">{item.date}</span>
                    </div>
                    <div className="text-xs text-muted-foreground/75 mt-0.5 flex items-center gap-1.5">
                      <span>
                        {item.mutualServers > 0
                          ? `${item.mutualServers} ${t('Colony Bersama')}`
                          : t('Tidak Ada Colony Bersama')}
                      </span>
                      {item.initialMessage && (
                        <>
                          <span>•</span>
                          <span className="truncate italic text-muted-foreground/90 max-w-[280px]">
                            "{item.initialMessage}"
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right Action Buttons */}
                <div className="flex items-center gap-2 shrink-0">
                  {activeTab !== 'spam' ? (
                    <>
                      <button
                        onClick={() => onIgnore(item)}
                        className="px-3.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted rounded-md transition-colors cursor-pointer"
                      >
                        {t('Abaikan')}
                      </button>
                      <button
                        onClick={() => onAccept(item)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-md transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t('Terima DM')}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => onAccept(item)}
                        className="px-3.5 py-1.5 text-xs font-semibold border border-border hover:bg-accent text-foreground rounded-md transition-colors cursor-pointer"
                      >
                        {t('Terima DM')}
                      </button>
                      <button
                        onClick={() => onReportSpam(item)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-destructive hover:bg-destructive/90 text-destructive-foreground rounded-md transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{t('Laporkan Spam')}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        </div>
      </ScrollArea>
    </div>
  );
}
