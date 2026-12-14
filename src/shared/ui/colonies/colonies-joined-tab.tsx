import { Users, Compass, Layers, Plus } from 'lucide-react';
import {
  FolderSectionHeader,
  RecentItemsStrip,
} from '@/shared/ui/rail-folder-section';
import { Button } from '@/shared/ui/button';
import { CountBadge } from '@/shared/ui/badge';
import { EmptyState } from '@/shared/ui/empty';
import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { PageSectionHeader } from '@/shared/ui/page-section-header';
import type { Colony } from '@/core/types';
import { ColonyAvatar } from '@/shared/ui/colony-icon';
import { ColonyCard } from '@/shared/ui/colonies/colony-card';
import type { ColoniesViewModel } from '@/shared/hooks/colonies/use-colonies-view';
import { formatUnreadBadge, resolveUnreadCount } from '@/shared/utils/rail-utils';

export interface ColoniesJoinedTabProps {
  model: ColoniesViewModel;
  unreadCounts?: Record<string, number | string>;
}

export function ColoniesJoinedTab({ model, unreadCounts }: ColoniesJoinedTabProps) {
  const {
    t,
    recentColonyIds,
    myColonies,
    removeRecentColony,
    handleSelectColony,
    colonyFolders,
    collapsedSectionIds,
    toggleFolderSectionCollapse,
    handleSaveFolderName,
    filteredMyColonies,
    prefs,
    performAction,
    toggleListItem,
    setNewListInitialIds,
    setIsNewListOpen,
    handleLeaveColony,
    handleOpenCreateColony,
    setActiveTab,
    searchQuery,
  } = model;

  return (
    <div className="space-y-6 w-full">
      {!searchQuery.trim() && (
        <RecentItemsStrip
          title={t('Colony yang Dibuka Sebelumnya')}
          description={t('Diurutkan dari yang paling baru dibuka')}
          items={recentColonyIds
            .map((id) => myColonies.find((c) => c.id === id))
            .filter((c): c is Colony => Boolean(c))
            .map((srv) => ({
              id: srv.id,
              label: srv.name,
              tooltip: `${srv.name} • ${srv.membersCount || 1} ${t('anggota')}`,
              data: srv,
              renderIcon: () => {
                const badge = formatUnreadBadge(
                  resolveUnreadCount(unreadCounts, srv.id, srv.unreadCount),
                );
                return (
                  <div className="relative">
                    <ColonyAvatar hub={srv} size="md" className="size-9 sm:w-10 sm:h-10" />
                    <CountBadge count={badge} placement="corner" />
                  </div>
                );
              },
            }))}
          onSelect={(srv) => handleSelectColony(srv.id)}
          onRemove={removeRecentColony}
          removeTitle={t('Hapus dari riwayat')}
          variant="squircle"
        />
      )}

      {(() => {
        const isSearching = Boolean(searchQuery.trim());
        const folderSections = !isSearching
          ? colonyFolders
              .map((folder) => ({
                folder,
                colonies: folder.itemIds
                  .map((id) => filteredMyColonies.find((c) => c.id === id))
                  .filter((c): c is Colony => Boolean(c)),
              }))
              .filter((sec) => sec.colonies.length > 0)
          : [];
        const folderedIds = new Set(folderSections.flatMap((s) => s.colonies.map((c) => c.id)));
        const unfolderedColonies = filteredMyColonies.filter((c) => !folderedIds.has(c.id));

        if (filteredMyColonies.length === 0) {
          return (
            <div className="space-y-3 w-full">
              <PageSectionHeader
                icon={Users}
                title={t('Daftar Colony')}
                count={0}
              />
              <EmptyState
                icon={<Layers className="size-8 stroke-[1.8] text-primary/80" />}
                title={t('Belum Bergabung dengan Colony')}
                description={t(
                  'Anda belum memiliki atau bergabung dengan colony komunitas. Buat colony baru atau jelajahi komunitas publik yang tersedia!'
                )}
                action={
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      onClick={handleOpenCreateColony}
                      className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold h-8 text-xs cursor-pointer shadow-2xs"
                    >
                      <Plus className="size-3.5 mr-1" /> {t('Buat Colony')}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveTab('explore')}
                      className="h-8 text-xs cursor-pointer"
                    >
                      <Compass className="size-3.5 mr-1" /> {t('Jelajahi Komunitas')}
                    </Button>
                  </div>
                }
              />
            </div>
          );
        }

        return (
          <div className="space-y-6 w-full">
            {folderSections.map(({ folder, colonies: fColonies }) => {
              const isCollapsed = Boolean(collapsedSectionIds[folder.id]);
              return (
                <div key={folder.id} className="space-y-3 w-full">
                  <FolderSectionHeader
                    folder={folder}
                    count={fColonies.length}
                    isCollapsed={isCollapsed}
                    onToggleCollapse={() => toggleFolderSectionCollapse(folder.id)}
                    onRename={(newName) => handleSaveFolderName(folder.id, newName)}
                    t={t}
                  />
                  {!isCollapsed && (
                    <div className={SURFACE_STYLES.CARD_GRID}>
                      {fColonies.map((srv) => (
                        <ColonyCard
                          key={srv.id}
                          colony={srv}
                          isJoined={true}
                          unreadCount={resolveUnreadCount(unreadCounts, srv.id, srv.unreadCount)}
                          isPinned={prefs.pinnedColonyIds.includes(srv.id)}
                          prefs={prefs}
                          onOpen={handleSelectColony}
                          onPrefsAction={performAction}
                          onTogglePin={(id) =>
                            performAction(id, prefs.pinnedColonyIds.includes(id) ? 'unpin_colony' : 'pin_colony')
                          }
                          onToggleListItem={toggleListItem}
                          onOpenNewList={(id) => {
                            setNewListInitialIds(id ? [id] : []);
                            setIsNewListOpen(true);
                          }}
                          onLeaveColony={handleLeaveColony}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {unfolderedColonies.length > 0 && (
              <div className="space-y-3 w-full">
                <PageSectionHeader
                  icon={Users}
                  title={folderSections.length > 0 ? t('Colony Lainnya') : t('Daftar Colony')}
                  count={unfolderedColonies.length}
                />
                <div className={SURFACE_STYLES.CARD_GRID}>
                  {unfolderedColonies.map((srv) => (
                    <ColonyCard
                      key={srv.id}
                      colony={srv}
                      isJoined={true}
                      unreadCount={resolveUnreadCount(unreadCounts, srv.id, srv.unreadCount)}
                      isPinned={prefs.pinnedColonyIds.includes(srv.id)}
                      prefs={prefs}
                      onOpen={handleSelectColony}
                      onPrefsAction={performAction}
                      onTogglePin={(id) =>
                        performAction(id, prefs.pinnedColonyIds.includes(id) ? 'unpin_colony' : 'pin_colony')
                      }
                      onToggleListItem={toggleListItem}
                      onOpenNewList={(id) => {
                        setNewListInitialIds(id ? [id] : []);
                        setIsNewListOpen(true);
                      }}
                      onLeaveColony={handleLeaveColony}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
