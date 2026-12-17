import type { ComponentProps } from 'react';
import { Layers, Pencil } from 'lucide-react';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import { useTranslation } from '@/core/i18n/index';
import { ProfileBoardSubtab } from '@/shared/ui/profile/profile-board-subtab.tsx';
import { ProfileActivitySubtab } from '@/shared/ui/profile/profile-activity-subtab.tsx';
import { ProfileWishlistSubtab } from '@/shared/ui/profile/profile-wishlist-subtab.tsx';
import { ProfileCollectionSubtab } from '@/shared/ui/profile/profile-collection-subtab';

type BoardProps = ComponentProps<typeof ProfileBoardSubtab>;
type ActivityProps = ComponentProps<typeof ProfileActivitySubtab>;
type WishlistProps = ComponentProps<typeof ProfileWishlistSubtab>;
type CollectionProps = ComponentProps<typeof ProfileCollectionSubtab>;
type ProfileSubTab = 'board' | 'activity' | 'wishlist' | 'collection';
type ViewMode = 'edit' | 'preview' | 'widgets';

export interface EditProfileTabsColumnProps {
  activeViewMode: ViewMode;
  setActiveViewMode: (mode: ViewMode) => void;
  profileSubTab: ProfileSubTab;
  setProfileSubTab: (tab: ProfileSubTab) => void;
  profileWidgets: BoardProps['profileWidgets'];
  persistWidgets: BoardProps['persistWidgets'];
  userColoniesList: BoardProps['userColoniesList'];
  userConnections: ActivityProps['userConnections'];
  onOpenConnectModal: () => void;
  wishlistItems: WishlistProps['wishlistItems'];
  catalogItems: WishlistProps['catalogItems'];
  ownedItems: CollectionProps['ownedItems'];
  currentUser?: CollectionProps['currentUser'];
  onProfilePatched?: CollectionProps['onProfilePatched'];
  newCustomWishlistInput: WishlistProps['newCustomWishlistInput'];
  setNewCustomWishlistInput: WishlistProps['setNewCustomWishlistInput'];
  onPreviewShopItem: WishlistProps['onPreviewShopItem'];
  onRemoveFromWishlist: WishlistProps['onRemoveFromWishlist'];
  onToggleWishlist: WishlistProps['onToggleWishlist'];
  onAddCustomWishlist: WishlistProps['onAddCustomWishlist'];
  onOpenShop: WishlistProps['onOpenShop'];
}

export function EditProfileTabsColumn({
  activeViewMode,
  setActiveViewMode,
  profileSubTab,
  setProfileSubTab,
  profileWidgets,
  persistWidgets,
  userColoniesList,
  userConnections,
  onOpenConnectModal,
  wishlistItems,
  catalogItems,
  ownedItems,
  currentUser,
  onProfilePatched,
  newCustomWishlistInput,
  setNewCustomWishlistInput,
  onPreviewShopItem,
  onRemoveFromWishlist,
  onToggleWishlist,
  onAddCustomWishlist,
  onOpenShop,
}: EditProfileTabsColumnProps) {
  const { t } = useTranslation();
  return (
    <div
      className={cn(
        'flex-1 min-w-0 min-h-0 md:h-full overflow-y-auto custom-scrollbar overflow-x-hidden space-y-4 flex-col',
        LAYOUT_DIALOG_SPACING.PANE_PADDING,
        activeViewMode === 'widgets' ? 'flex' : 'hidden',
        activeViewMode === 'widgets' ? 'md:flex md:order-1 xl:order-none' : 'md:hidden',
        'xl:flex',
        'w-full md:w-1/2 xl:flex-1',
        'border-b-0 md:border-r xl:border-r-0 border-border/60'
      )}
    >
      <div className="hidden md:flex xl:hidden items-center p-1 bg-muted/60 rounded-xl gap-1 border border-border/50 shrink-0">
        <button
          type="button"
          onClick={() => setActiveViewMode('edit')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode !== 'widgets'
              ? 'bg-card text-foreground shadow-xs border border-border/80'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Pencil className="size-3.5" />
          <span>{t('Edit Profil')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveViewMode('widgets')}
          className={cn(
            'flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer',
            activeViewMode === 'widgets'
              ? 'bg-card text-foreground shadow-xs border border-border/80'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Layers className="size-3.5" />
          <span>{t('Widget & Tab')}</span>
        </button>
      </div>

      <div className="flex items-center border-b border-border/60 gap-6 text-xs font-bold pb-2">
        <button
          type="button"
          onClick={() => setProfileSubTab('board')}
          className={cn(
            'pb-2 transition-colors relative cursor-pointer',
            profileSubTab === 'board'
              ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t('Board')}
        </button>
        <button
          type="button"
          onClick={() => setProfileSubTab('activity')}
          className={cn(
            'pb-2 transition-colors relative cursor-pointer',
            profileSubTab === 'activity'
              ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t('Activity')}
        </button>
        <button
          type="button"
          onClick={() => setProfileSubTab('wishlist')}
          className={cn(
            'pb-2 transition-colors relative cursor-pointer',
            profileSubTab === 'wishlist'
              ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t('Wishlist')}
        </button>
        <button
          type="button"
          onClick={() => setProfileSubTab('collection')}
          className={cn(
            'pb-2 transition-colors relative cursor-pointer',
            profileSubTab === 'collection'
              ? 'text-sidebar-primary border-b-2 border-sidebar-primary'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {t('Koleksi')}
        </button>
      </div>

      {profileSubTab === 'board' && (
        <ProfileBoardSubtab
          profileWidgets={profileWidgets}
          persistWidgets={persistWidgets}
          userColoniesList={userColoniesList}
        />
      )}

      {profileSubTab === 'activity' && (
        <ProfileActivitySubtab
          profileWidgets={profileWidgets}
          persistWidgets={persistWidgets}
          userConnections={userConnections}
          onOpenConnectModal={onOpenConnectModal}
        />
      )}

      {profileSubTab === 'wishlist' && (
        <ProfileWishlistSubtab
          wishlistItems={wishlistItems}
          catalogItems={catalogItems}
          newCustomWishlistInput={newCustomWishlistInput}
          setNewCustomWishlistInput={setNewCustomWishlistInput}
          onPreviewShopItem={onPreviewShopItem}
          onRemoveFromWishlist={onRemoveFromWishlist}
          onToggleWishlist={onToggleWishlist}
          onAddCustomWishlist={onAddCustomWishlist}
          onOpenShop={onOpenShop}
        />
      )}

      {profileSubTab === 'collection' && (
        <ProfileCollectionSubtab
          ownedItems={ownedItems}
          equippedCosmetics={profileWidgets}
          currentUser={currentUser}
          onPreviewShopItem={onPreviewShopItem}
          onProfilePatched={onProfilePatched}
          onOpenShop={onOpenShop}
        />
      )}
    </div>
  );
}

