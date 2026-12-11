import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { LAYOUT_DIALOG_SPACING } from '@/lib/layout-constants';
import { TwoPaneSaveBarPortalContext } from '@/shared/ui/floating-save-bar';
import { TwoPaneSettingsSidebar } from './two-pane-settings-sidebar';
import { useSettingsScrollSpy } from './use-settings-scroll-spy';

export interface SettingsNavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  isDanger?: boolean;
  onClick?: () => void;
  /** Sub-items shown as indented scroll-spy nav (Discord "Data & Privacy" style) */
  subItems?: { id: string; label: string }[];
}

export interface SettingsNavGroup {
  key?: string;
  title?: string;
  items: SettingsNavItem[];
}

export interface TwoPaneSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: string;
  sidebarHeader?: React.ReactNode;
  groups: SettingsNavGroup[];
  activeSection: string;
  onSectionChange: (sectionId: string) => void;
  footerAction?: React.ReactNode;
  saveBar?: React.ReactNode;
  children: React.ReactNode;
  contentClassName?: string;
  className?: string;
  initialMobileView?: 'menu' | 'detail';
  /** Ref to the scrollable content div so scroll-spy can attach */
  contentScrollRef?: React.RefObject<HTMLDivElement | null>;
}

export function TwoPaneSettingsDialog({
  open,
  onOpenChange,
  title = 'Pengaturan',
  sidebarHeader,
  groups,
  activeSection,
  onSectionChange,
  footerAction,
  saveBar,
  children,
  contentClassName,
  className,
  initialMobileView = 'menu',
  contentScrollRef: externalScrollRef,
}: TwoPaneSettingsDialogProps) {
  const { t } = useTranslation();
  const [mobileView, setMobileView] = useState<'menu' | 'detail'>(initialMobileView);
  const [activeSubIds, setActiveSubIds] = useState<string[]>([]);
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);
  const [saveBarContainer, setSaveBarContainer] = useState<HTMLDivElement | null>(null);
  const internalScrollRef = useRef<HTMLDivElement>(null);
  const scrollRef = externalScrollRef ?? internalScrollRef;

  useEffect(() => {
    if (open) {
      setMobileView(initialMobileView);
    }
  }, [open, initialMobileView]);

  // Reset scroll to top and clear sub-items when section changes
  useEffect(() => {
    setActiveSubIds([]);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeSection, scrollRef]);

  const activeItem = useMemo(() => {
    for (const group of groups) {
      const found = group.items.find((i) => i.id === activeSection);
      if (found) return found;
      for (const item of group.items) {
        if (item.subItems?.some((sub) => sub.id === activeSection)) {
          return item;
        }
      }
    }
    return null;
  }, [groups, activeSection]);

  const activeSubItem = useMemo(() => {
    if (!activeItem?.subItems) return null;
    return activeItem.subItems.find((sub) => sub.id === activeSection) || null;
  }, [activeItem, activeSection]);

  // Only the active section is expanded; previous sections collapse automatically
  useEffect(() => {
    if (activeItem?.id) {
      setExpandedSectionId(activeItem.id);
    }
  }, [activeItem?.id]);

  useSettingsScrollSpy({
    activeItem,
    activeSection,
    scrollRef,
    setActiveSubIds,
  });

  const scrollToSubItem = useCallback(
    (subId: string, parentItemId?: string) => {
      if (parentItemId && parentItemId !== activeSection && activeItem?.id !== parentItemId) {
        onSectionChange(parentItemId);
      }
      setMobileView('detail');
      requestAnimationFrame(() => {
        setTimeout(() => {
          const container = scrollRef.current;
          if (!container) return;
          const el = container.querySelector(`#${CSS.escape(subId)}`);
          if (el) {
            const containerTop = container.getBoundingClientRect().top;
            const elTop = el.getBoundingClientRect().top;
            const offset = elTop - containerTop + container.scrollTop - 20;
            container.scrollTo({ top: offset, behavior: 'smooth' });
          }
          setActiveSubIds([subId]);
        }, 80);
      });
    },
    [scrollRef, activeSection, activeItem?.id, onSectionChange],
  );

  useEffect(() => {
    if (!open || !activeSubItem || activeSubItem.id !== activeSection) return;
    const tId = setTimeout(() => {
      const container = scrollRef.current;
      if (!container) return;
      const el = container.querySelector(`#${CSS.escape(activeSubItem.id)}`);
      if (el) {
        const containerTop = container.getBoundingClientRect().top;
        const elTop = el.getBoundingClientRect().top;
        container.scrollTo({ top: elTop - containerTop + container.scrollTop - 20, behavior: 'smooth' });
      }
    }, 90);
    return () => clearTimeout(tId);
  }, [open, activeSection, activeSubItem, scrollRef]);

  const handleSelectSubItem = (parentItem: SettingsNavItem, sub: { id: string; label: string }) => {
    setExpandedSectionId(parentItem.id);
    if (sub.id === 'account-family' || sub.id === 'family') {
      onSectionChange(sub.id);
    } else if (activeSection !== parentItem.id && activeItem?.id !== parentItem.id) {
      onSectionChange(parentItem.id);
    }
    scrollToSubItem(sub.id, parentItem.id);
  };

  const handleSelectSection = (item: SettingsNavItem) => {
    setExpandedSectionId(item.id);
    if (item.onClick) {
      item.onClick();
    } else {
      onSectionChange(item.id);
      setMobileView('detail');
      if (scrollRef.current) {
        scrollRef.current.scrollTop = 0;
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        size="two-pane"
        showCloseButton={false}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className={cn(
          LAYOUT_DIALOG_SPACING.TWO_PANE_CONTAINER,
          className,
        )}
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>

        <TwoPaneSettingsSidebar
          title={title}
          onOpenChange={onOpenChange}
          sidebarHeader={sidebarHeader}
          groups={groups}
          activeSection={activeSection}
          activeItem={activeItem}
          expandedSectionId={expandedSectionId}
          setExpandedSectionId={setExpandedSectionId}
          handleSelectSection={handleSelectSection}
          activeSubIds={activeSubIds}
          handleSelectSubItem={handleSelectSubItem}
          footerAction={footerAction}
          mobileView={mobileView}
        />

        {/* ── Right Content / Detail Pane ── */}
        <section
          className={cn(
            'flex-1 min-w-0 h-full min-h-0 bg-background flex flex-col relative overflow-hidden',
            mobileView === 'detail' ? 'flex w-full' : 'hidden md:flex',
          )}
        >
          {/* Top App Bar Header (Discord 1:1 Parity) */}
          <div className={LAYOUT_DIALOG_SPACING.HEADER_CONTAINER}>
            {/* Left: Mobile back button (when in detail view) + Section Title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setMobileView('menu')}
                className="md:hidden h-8 px-2 gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground -ml-2 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>{t('Menu')}</span>
              </Button>
              <div className="flex items-center gap-2 min-w-0">
                {activeItem?.icon && <span className="shrink-0 text-muted-foreground">{activeItem.icon}</span>}
                <h1 className="text-base font-bold text-foreground truncate tracking-tight">
                  {activeSubItem?.label || activeItem?.label || title}
                </h1>
              </div>
            </div>

            {/* Right Suffix: Close (X) Button */}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="size-8 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              title={t('Tutup')}
              aria-label={t('Tutup')}
            >
              <X className="w-4 h-4 stroke-[2.2]" />
            </button>
          </div>

          {/* Scrollable Content Container */}
          <div
            ref={scrollRef as React.RefObject<HTMLDivElement>}
            className={cn(
              LAYOUT_DIALOG_SPACING.BODY_PADDING,
              contentClassName,
            )}
          >
            <div className="w-full min-w-0">
              <TwoPaneSaveBarPortalContext.Provider value={saveBarContainer}>
                {children}
              </TwoPaneSaveBarPortalContext.Provider>
            </div>
          </div>

          {/* Docked (< lg) / Floating (>= lg) Save Bar Slot */}
          <div ref={setSaveBarContainer} className="shrink-0" />
          {saveBar}
        </section>
      </DialogContent>
    </Dialog>
  );
}
