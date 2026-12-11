import React from 'react';
import { Inbox, UserX, ShieldAlert } from 'lucide-react';
import { EmptyState } from '@/shared/ui/empty';
import { useTranslation } from '@/core/i18n/index';
import type { MessageRequestsTab } from '@/features/message-requests/domain/entities/index';

export interface MessageRequestsEmptyStateProps {
  activeTab: MessageRequestsTab;
  className?: string;
}

/**
 * Reusable DRY empty state component for Message Requests tabs
 * Uses EmptyIconBadge across "Semua", "Luar Kontak", and "Spam" tabs.
 */
export function MessageRequestsEmptyState({
  activeTab,
  className,
}: MessageRequestsEmptyStateProps) {
  const { t } = useTranslation();

  const emptyConfig: Record<
    MessageRequestsTab,
    { title: string; description: string; icon: React.ReactNode }
  > = {
    requests: {
      title: t('Tidak ada permintaan pesan'),
      description: t('Saat orang yang bukan teman Anda mengirim pesan langsung, pesannya akan muncul di sini.'),
      icon: <Inbox className="w-8 h-8 stroke-[1.8] text-primary/80" />,
    },
    non_contacts: {
      title: t('Tidak ada permintaan dari luar kontak'),
      description: t('Semua pesan dari pengguna di luar daftar kontak Anda difilter dan dikelompokkan di sini.'),
      icon: <UserX className="w-8 h-8 stroke-[1.8] text-primary/80" />,
    },
    spam: {
      title: t('Tidak ada pesan spam'),
      description: t('Pesan mencurigakan atau yang ditandai sebagai spam akan dikarantina di tab ini.'),
      icon: <ShieldAlert className="w-8 h-8 stroke-[1.8] text-primary/80" />,
    },
  };

  const { title, description, icon } = emptyConfig[activeTab] || emptyConfig.requests;

  return (
    <EmptyState
      icon={icon}
      title={title}
      description={description}
      className={className}
    />
  );
}
