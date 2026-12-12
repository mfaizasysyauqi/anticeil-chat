import { ChevronDown, Droplet } from 'lucide-react';
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@/shared/ui/dropdown-menu';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { ITEM_TYPE_OPTIONS } from '@/shared/contracts/shop/shop-constants';
import type { ShopViewState } from '@/features/shop/presentation/hooks/use-shop-view';

export interface ShopViewHeaderMoreMenuProps {
  shop: ShopViewState;
}

export function ShopViewHeaderMoreMenu({ shop }: ShopViewHeaderMoreMenuProps) {
  const { t } = useTranslation();
  const {
    activeTab,
    setActiveTab,
    expandedMoreSubmenu,
    setExpandedMoreSubmenu,
    setBrowseCategory,
    selectedApp,
    setSelectedApp,
    setSearchQuery,
    setIsMoreOpen,
    showAppShops,
    showDewShop,
    showBrowse,
    appShops,
    handleShowAllCatalog,
  } = shop;

  return (
    <DropdownMenuContent
      align="start"
      className="w-64 max-w-[calc(100vw-24px)] max-h-[80vh] overflow-y-auto custom-scrollbar bg-card/95 backdrop-blur-md border border-border text-foreground z-[160] p-1.5 space-y-1 shadow-2xl rounded-xl"
    >
      {/* A. Collapsed Browse Submenu (Accordion to prevent mobile flyout horizontal overflow) */}
      {!showBrowse && (
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpandedMoreSubmenu((prev) => (prev === 'browse' ? null : 'browse'));
            }}
            className={cn(
              'w-full flex items-center justify-between text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted transition-colors text-left',
              (activeTab === 'browse' || activeTab === 'all') && 'text-primary font-bold bg-primary/10'
            )}
          >
            <span>{t('Browse')}</span>
            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 transition-transform duration-200 opacity-70',
                expandedMoreSubmenu === 'browse' && 'rotate-180'
              )}
            />
          </button>
          {expandedMoreSubmenu === 'browse' && (
            <div className="pl-2 pr-1 py-1 space-y-0.5 border-l-2 border-primary/30 ml-2 my-0.5">
              {ITEM_TYPE_OPTIONS.map((opt) => (
                <DropdownMenuItem
                  key={opt.id}
                  onClick={() => {
                    setActiveTab('browse');
                    setBrowseCategory(opt.id);
                    shop.setSelectedTypes([opt.id]);
                    setIsMoreOpen(false);
                  }}
                  className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
                >
                  {t(opt.label)}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator className="bg-border/60 my-1" />
              <DropdownMenuItem
                onClick={() => {
                  setActiveTab('browse');
                  setBrowseCategory('collabs');
                  shop.setShowOnlyFeatured(true);
                  setIsMoreOpen(false);
                }}
                className="text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted"
              >
                {t('Featured')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handleShowAllCatalog}
                className="text-xs cursor-pointer py-1.5 px-2.5 font-semibold text-primary rounded-md hover:bg-primary/10"
              >
                {t('Shop All')}
              </DropdownMenuItem>
            </div>
          )}
        </div>
      )}

      {/* B. Collapsed Dew Shop */}
      {!showDewShop && (
        <DropdownMenuItem
          onClick={() => {
            setActiveTab('dew');
            setBrowseCategory(null);
            setSelectedApp(null);
            setIsMoreOpen(false);
          }}
          className={cn(
            'text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted flex items-center justify-between',
            activeTab === 'dew' && 'text-currency-dew-text font-bold bg-currency-dew/10'
          )}
        >
          <div className="flex items-center gap-1.5">
            <Droplet className="w-3.5 h-3.5 text-currency-dew-text shrink-0" />
            <span>{t('Dew Shop')}</span>
          </div>
        </DropdownMenuItem>
      )}

      {/* C. Collapsed App Shops Submenu (Accordion to prevent mobile flyout horizontal overflow) */}
      {!showAppShops && (
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setExpandedMoreSubmenu((prev) => (prev === 'app_shops' ? null : 'app_shops'));
            }}
            className={cn(
              'w-full flex items-center justify-between text-xs cursor-pointer py-1.5 px-2.5 font-medium rounded-md hover:bg-muted transition-colors text-left',
              activeTab === 'app_shops' && 'text-primary font-bold bg-primary/10'
            )}
          >
            <span>{selectedApp ? `${selectedApp}` : t('App Shops')}</span>
            <ChevronDown
              className={cn(
                'w-3.5 h-3.5 transition-transform duration-200 opacity-70',
                expandedMoreSubmenu === 'app_shops' && 'rotate-180'
              )}
            />
          </button>
          {expandedMoreSubmenu === 'app_shops' && (
            <div className="pl-2 pr-1 py-1 space-y-0.5 border-l-2 border-primary/30 ml-2 my-0.5">
              <div className="text-xss font-bold text-muted-foreground uppercase tracking-wider px-2 py-1">
                {t('Aplikasi Anticeil')}
              </div>
              {appShops.map((app) => (
                <DropdownMenuItem
                  key={app.id}
                  onClick={() => {
                    setActiveTab('app_shops');
                    setSelectedApp(app.name);
                    setSearchQuery(app.query);
                    setIsMoreOpen(false);
                  }}
                  className="flex items-center gap-2.5 px-2 py-1.5 text-xs rounded-md cursor-pointer hover:bg-muted font-medium transition-colors"
                >
                  <div className={cn('size-6 rounded-md border flex items-center justify-center text-xs shrink-0 shadow-xs p-1', app.iconBg)}>
                    <app.icon className="w-3.5 h-3.5 shrink-0" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-xs font-semibold text-foreground">{app.name}</div>
                  </div>
                  <span className={cn('text-[9px] font-bold px-1.5 py-0.5 rounded border shrink-0', app.tagColor)}>
                    {app.tag}
                  </span>
                </DropdownMenuItem>
              ))}
            </div>
          )}
        </div>
      )}
    </DropdownMenuContent>
  );
}
