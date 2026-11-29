import React, { useState, useMemo } from 'react';
import {
  Plus,
  Compass,
  Loader2,
  Gamepad2,
  Code2,
  Music2,
  GraduationCap,
  Sparkles,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ColonyCard } from './colony-card';
import type { Colony } from '@/chat/chat-types';
import { cn } from '@/lib/utils';
import { SURFACE_STYLES } from '@/lib/design-tokens';
import { PageSectionHeader } from '@/components/ui/page-section-header';

export interface ColoniesExploreTabProps {
  filteredExplore: Colony[];
  isLoadingPublic: boolean;
  handleOpenCreateColony: () => void;
  handleJoinPublic: (pub: Colony) => Promise<void> | void;
  joinedColonyIds?: string[];
  handleSelectColony?: (colonyId: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

const CATEGORIES = [
  { id: 'all', label: 'Semua', icon: Compass },
  { id: 'gaming', label: 'Gaming', icon: Gamepad2 },
  { id: 'tech', label: 'Teknologi & Koding', icon: Code2 },
  { id: 'music', label: 'Musik & Audio', icon: Music2 },
  { id: 'education', label: 'Edukasi & Riset', icon: GraduationCap },
  { id: 'community', label: 'Sosial & Hangout', icon: Sparkles },
];

export function ColoniesExploreTab({
  filteredExplore,
  isLoadingPublic,
  handleOpenCreateColony,
  handleJoinPublic,
  joinedColonyIds = [],
  handleSelectColony,
  t,
}: ColoniesExploreTabProps) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [joiningColonyId, setJoiningColonyId] = useState<string | null>(null);

  const categorizedList = useMemo(() => {
    if (selectedCategory === 'all') return filteredExplore;
    const cat = selectedCategory.toLowerCase();
    return filteredExplore.filter((c) => {
      const matchTag = c.tags && c.tags.some((tag) => tag.toLowerCase().includes(cat));
      const matchDesc = c.description && c.description.toLowerCase().includes(cat);
      const matchName = c.name && c.name.toLowerCase().includes(cat);
      const matchCategory = c.category && c.category.toLowerCase() === cat;
      return matchTag || matchDesc || matchName || matchCategory;
    });
  }, [filteredExplore, selectedCategory]);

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
      {/* ── Category Filter Tabs (Reusable Tabs System) ── */}
      <div className="space-y-3">
        <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="w-full">
          <TabsList className="h-auto p-1 bg-muted/40 border border-border/60 rounded-lg flex items-center gap-1 overflow-x-auto scrollbar-none justify-start">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <TabsTrigger
                  key={cat.id}
                  value={cat.id}
                  className="h-7 px-2.5 text-xs font-medium rounded-md gap-1.5 shrink-0 data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:font-semibold data-[state=active]:shadow-xs"
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{cat.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        <PageSectionHeader
          icon={Compass}
          title={t('Daftar Direktori Komunitas')}
          count={categorizedList.length}
        />
      </div>

      {/* ── 4. Grid of Discoverable Colony Cards (Reusable ColonyCard) ── */}
      {isLoadingPublic ? (
        <div className="h-56 flex flex-col items-center justify-center text-center p-6 text-muted-foreground bg-card border border-border rounded-xl w-full">
          <Loader2 className="w-8 h-8 animate-spin text-sidebar-primary mb-2" />
          <p className="text-xs font-medium">{t('Memuat direktori colony komunitas...')}</p>
        </div>
      ) : categorizedList.length === 0 ? (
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
          {categorizedList.map((pub) => (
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
