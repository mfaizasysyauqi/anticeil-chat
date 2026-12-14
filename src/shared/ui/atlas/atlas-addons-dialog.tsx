import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { TwoPaneSettingsDialog, type SettingsNavGroup } from '@/shared/ui/two-pane-settings-dialog';
import { ATLAS_ADDON_SECTIONS } from '@/shared/ui/atlas/atlas-addons-constants';
import {
  AtlasAddonsSectionBody,
  type AtlasAddonsSectionBodyProps,
} from '@/shared/ui/atlas/atlas-addons-page';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export interface AtlasAddonsDialogProps extends AtlasAddonsSectionBodyProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSectionChange: (section: AtlasAddonsSection) => void;
}

export function AtlasAddonsDialog({
  open,
  onOpenChange,
  section,
  onSectionChange,
  ...bodyProps
}: AtlasAddonsDialogProps) {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState('');

  const groups = useMemo<SettingsNavGroup[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    const visibleItems = ATLAS_ADDON_SECTIONS.filter((item) => item.showInMenu !== false)
      .filter((item) => !query || t(item.label).toLowerCase().includes(query))
      .map((item) => {
        const ItemIcon = item.icon;
        return {
          id: item.id,
          label: t(item.label),
          icon: <ItemIcon className="size-4" />,
        };
      });

    return visibleItems.length > 0
      ? [{ id: 'atlas-addons', label: t('Atlas Add-Ons'), items: visibleItems }]
      : [];
  }, [searchQuery, t]);

  return (
    <TwoPaneSettingsDialog
      open={open}
      onOpenChange={onOpenChange}
      title={t('Atlas Add-Ons')}
      groups={groups}
      activeSection={section}
      onSectionChange={(id) => onSectionChange(id as AtlasAddonsSection)}
      initialMobileView="detail"
      sidebarHeader={
        <div className="h-8 px-2.5 flex items-center gap-1.5 rounded-chip bg-muted/60 focus-within:bg-muted border border-border text-foreground text-xs transition-colors">
          <Search className="size-3.5 shrink-0 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('Pencarian')}
            className="w-full bg-transparent border-0 outline-none p-0 text-foreground placeholder:text-muted-foreground text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              aria-label={t('Hapus pencarian')}
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      }
    >
      <div className="w-full">
        <AtlasAddonsSectionBody section={section} {...bodyProps} />
      </div>
    </TwoPaneSettingsDialog>
  );
}
