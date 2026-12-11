import { useState } from 'react';
import {
  Plus,
  Compass,
  Loader2,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty';
import { ColonyCard } from './colony-card';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';

export interface ColoniesExploreTabProps {
  filteredExplore: Colony[];
  isLoadingPublic: boolean;
  handleOpenCreateColony: () => void;
  handleJoinPublic: (pub: Colony) => Promise<void> | void;
  joinedColonyIds?: string[];
  handleSelectColony?: (colonyId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColoniesExploreTab({
  filteredExplore,
  isLoadingPublic,
  handleOpenCreateColony,
  handleJoinPublic,
  joinedColonyIds = [],
  handleSelectColony,
  t,
}: ColoniesExploreTabProps) {
  const [joiningColonyId, setJoiningColonyId] = useState<string | null>(null);

  const onJoin = async (colony: Colony) => {
    setJoiningColonyId(colony.id);
    try {
      await handleJoinPublic(colony);
    } finally {
      setJoiningColonyId(null);
    }
  };

  return (
    <div className="space-y-6 w-full text-foreground">
      <PageSectionHeader
        icon={Compass}
        title={t('Daftar Colony')}
        count={filteredExplore.length}
      />

      {/* ── Grid of Discoverable Colony Cards (Reusable ColonyCard) ── */}
      {isLoadingPublic ? (
        <div className="h-56 flex flex-col items-center justify-center text-center p-6 text-muted-foreground bg-card border border-border rounded-xl w-full">
          <Loader2 className="w-8 h-8 animate-spin text-sidebar-primary mb-2" />
          <p className="text-xs font-medium">{t('Memuat direktori colony komunitas...')}</p>
        </div>
      ) : filteredExplore.length === 0 ? (
        <EmptyState
          icon={<Compass className="w-8 h-8 stroke-[1.8] text-primary/80" />}
          title={
            filteredExplore.length === 0
              ? t('Belum Ada Colony Publik')
              : t('Tidak Ada Colony di Kategori Ini')
          }
          description={
            filteredExplore.length === 0
              ? t('Belum ada colony publik yang dapat dijelajahi. Buat colony baru atau bergabung melalui tautan/kode undangan!')
              : t('Belum ada colony publik yang cocok dengan filter atau pencarian Anda.')
          }
          action={
            <Button
              size="sm"
              variant="teal"
              onClick={handleOpenCreateColony}
              className="h-8 px-4 text-xs font-semibold cursor-pointer shadow-xs gap-1.5"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{t('Buat Colony Baru')}</span>
            </Button>
          }
        />
      ) : (
        <div className={SURFACE_STYLES.CARD_GRID}>
          {filteredExplore.map((pub) => (
            <ColonyCard
              key={pub.id}
              colony={pub}
              isJoined={joinedColonyIds.includes(pub.id)}
              onJoin={onJoin}
              onOpen={handleSelectColony}
              isJoining={joiningColonyId === pub.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
