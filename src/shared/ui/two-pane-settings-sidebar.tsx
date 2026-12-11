import React from 'react';
import { ChevronRight, X } from 'lucide-react';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import type { SettingsNavGroup, SettingsNavItem } from './two-pane-settings-dialog';

export interface TwoPaneSettingsSidebarProps {
  title: string;
  onOpenChange: (open: boolean) => void;
  sidebarHeader?: React.ReactNode;
  groups: SettingsNavGroup[];
  activeSection: string;
  activeItem: SettingsNavItem | null;
  expandedSectionId: string | null;
  setExpandedSectionId: React.Dispatch<React.SetStateAction<string | null>>;
  handleSelectSection: (item: SettingsNavItem) => void;
  activeSubIds: string[];
  handleSelectSubItem: (parentItem: SettingsNavItem, sub: { id: string; label: string }) => void;
  footerAction?: React.ReactNode;
  mobileView: 'menu' | 'detail';
}

export function TwoPaneSettingsSidebar({
  title,
  onOpenChange,
  sidebarHeader,
  groups,
  activeSection,
  activeItem,
  expandedSectionId,
  setExpandedSectionId,
  handleSelectSection,
  activeSubIds,
  handleSelectSubItem,
  footerAction,
  mobileView,
}: TwoPaneSettingsSidebarProps) {
  const { t } = useTranslation();

  return (
    <aside
      className={cn(
        'bg-sidebar border-r border-sidebar-border flex-col overflow-hidden select-none shrink-0',
        mobileView === 'menu' ? 'flex w-full h-full md:w-56 lg:w-64' : 'hidden md:flex md:w-56 lg:w-64',
      )}
    >
      {/* Mobile Menu Header */}
      <div className="flex md:hidden items-center justify-between px-4 py-3 border-b border-sidebar-border bg-sidebar shrink-0">
        <span className="text-sm font-bold text-foreground truncate">{title}</span>
        <button
          type="button"
          onClick={() => onOpenChange(false)}
          className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-sidebar-accent transition-colors cursor-pointer shrink-0 flex items-center justify-center"
          title={t('Tutup')}
          aria-label={t('Tutup')}
        >
          <X className="w-4 h-4 stroke-[2.2]" />
        </button>
      </div>

      <div className={cn(LAYOUT_DIALOG_SPACING.SIDEBAR_PADDING, 'flex-1 flex flex-col min-h-0')}>
        {/* Sidebar header (e.g. Colony info or User card) */}
        {sidebarHeader && <div className="mb-4">{sidebarHeader}</div>}

        {/* Navigation groups */}
        <div className="space-y-4 flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar">
          {groups.map((group, groupIdx) => (
            <div key={group.key || group.title || groupIdx} className="space-y-0.5">
              {group.title && (
                <div className="text-xss md:text-2xs font-bold text-muted-foreground uppercase tracking-wider px-2.5 py-1">
                  {group.title}
                </div>
              )}
              {group.items.map((item) => {
                const isItemActive = activeSection === item.id || activeItem?.id === item.id;
                const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);
                const isExpanded = hasSubItems && expandedSectionId === item.id;

                return (
                  <div key={item.id}>
                    <div className="flex items-center w-full">
                      <button
                        type="button"
                        onClick={() => handleSelectSection(item)}
                        className={cn(
                          'flex-1 min-w-0 flex items-center gap-2.5 px-3 py-2.5 md:py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left',
                          isItemActive
                            ? 'bg-sidebar-accent text-foreground font-bold shadow-2xs'
                            : 'text-muted-foreground hover:bg-sidebar-accent/50 hover:text-foreground',
                          item.isDanger && 'text-destructive hover:bg-destructive/10 hover:text-destructive',
                        )}
                      >
                        {item.icon && <span className="shrink-0">{item.icon}</span>}
                        <span className="truncate flex-1">{item.label}</span>
                        {item.badge && <span className="ml-auto mr-1">{item.badge}</span>}
                        {!hasSubItems && (
                          <ChevronRight className={cn("w-4 h-4 text-muted-foreground/50 md:hidden shrink-0", !item.badge && "ml-auto")} />
                        )}
                      </button>

                      {hasSubItems && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedSectionId((prev) => (prev === item.id ? null : item.id));
                          }}
                          className="p-1.5 mr-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50 shrink-0 transition-colors cursor-pointer"
                          title={isExpanded ? t('Tutup submenu') : t('Buka submenu')}
                          aria-label={isExpanded ? t('Tutup submenu') : t('Buka submenu')}
                        >
                          <ChevronRight
                            className={cn(
                              'w-3.5 h-3.5 transition-transform duration-200',
                              isExpanded ? 'rotate-90 text-foreground' : 'text-muted-foreground/60'
                            )}
                          />
                        </button>
                      )}
                    </div>

                    {/* Discord / Anticeil docs style multi-heading sub-items with scroll-spy */}
                    {isExpanded && hasSubItems && (
                      <div className="ml-3 mt-0.5 mb-1 relative">
                        {/* Inactive base vertical guide rail */}
                        <div className="absolute left-2 top-0 bottom-0 w-px bg-sidebar-border" />
                        <div className="space-y-0.5">
                          {item.subItems!.map((sub, idx) => {
                            const isSubActive =
                              activeSubIds.includes(sub.id) ||
                              activeSection === sub.id ||
                              (activeSubIds.length === 0 && idx === 0 && isItemActive);
                            const isPrevActive =
                              idx > 0 &&
                              (activeSubIds.includes(item.subItems![idx - 1].id) ||
                                (activeSubIds.length === 0 && idx === 1 && isItemActive));
                            const isNextActive =
                              idx < item.subItems!.length - 1 &&
                              activeSubIds.includes(item.subItems![idx + 1].id);

                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => handleSelectSubItem(item, sub)}
                                className={cn(
                                  'w-full text-left pl-5 pr-2 py-1.5 md:py-1 text-xs md:text-2xs rounded-md transition-colors cursor-pointer relative',
                                  isSubActive
                                    ? 'text-foreground font-bold'
                                    : 'text-muted-foreground/70 hover:text-foreground font-medium',
                                )}
                              >
                                {/* Connected active indicator rail */}
                                {isSubActive && (
                                  <span
                                    className={cn(
                                      'absolute left-[7.5px] w-[2px] bg-foreground shadow-xs z-10 transition-all duration-150',
                                      isPrevActive ? '-top-0.5' : 'top-1 rounded-t-full',
                                      isNextActive ? '-bottom-0.5' : 'bottom-1 rounded-b-full',
                                    )}
                                  />
                                )}
                                <span className="truncate">{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Footer action (Logout or Delete Colony) */}
        {footerAction && (
          <div className="pt-3 border-t border-sidebar-border mt-auto shrink-0">
            {footerAction}
          </div>
        )}
      </div>
    </aside>
  );
}
