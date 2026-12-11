import { Check } from 'lucide-react';
import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
} from '@/shared/ui/context-menu';
import { toast } from 'sonner';
import { cn } from '@/shared/utils/index';
import { userSettingsApi } from '@/features/user-settings/data/datasources/user-settings-api';

interface ColonySidebarContextMenuProps {
  hideMutedChannels: boolean;
  setHideMutedChannels: (value: boolean) => void;
  onOpenCreateChannel: () => void;
  onOpenCreateCategory?: () => void;
  onOpenInvite: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonySidebarContextMenu({
  hideMutedChannels,
  setHideMutedChannels,
  onOpenCreateChannel,
  onOpenCreateCategory,
  onOpenInvite,
  t,
}: ColonySidebarContextMenuProps) {
  return (
    <ContextMenuContent className="w-56 bg-card border-border text-foreground">
      <ContextMenuItem
        onClick={() => {
          const next = !hideMutedChannels;
          setHideMutedChannels(next);
          userSettingsApi.updateSettings({ appearance: { hideMutedChannels: next } as any }).catch(() => {});
          toast.info(
            next
              ? t('Menyembunyikan channel yang dibisukan')
              : t('Menampilkan channel yang dibisukan'),
          );
        }}
        className="flex items-center justify-between cursor-pointer"
      >
        <span>{t('Hide Muted Channels')}</span>
        <div
          className={cn(
            'w-4 h-4 rounded border flex items-center justify-center transition-colors',
            hideMutedChannels
              ? 'bg-primary border-primary text-primary-foreground'
              : 'border-muted-foreground/60',
          )}
        >
          {hideMutedChannels && <Check className="w-3 h-3 stroke-[3]" />}
        </div>
      </ContextMenuItem>

      <ContextMenuSeparator />

      <ContextMenuItem
        onClick={onOpenCreateChannel}
        className="cursor-pointer"
      >
        <span>{t('Create Channel')}</span>
      </ContextMenuItem>

      <ContextMenuItem
        onClick={() => onOpenCreateCategory?.()}
        className="cursor-pointer"
      >
        <span>{t('Create Category')}</span>
      </ContextMenuItem>

      <ContextMenuItem
        onClick={onOpenInvite}
        className="cursor-pointer"
      >
        <span>{t('Invite to Colony')}</span>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
