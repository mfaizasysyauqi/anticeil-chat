import type { RefObject } from 'react';
import {
  AtSign,
  BarChart2,
  CalendarPlus,
  LayoutGrid,
  MapPin,
  MessageSquarePlus,
  Mic,
  Plus,
  Upload,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import type { ColonyChannel } from '@/core/types';

type QuickSchedulePreset = 'tomorrow-9am' | 'tomorrow-1pm' | 'monday-9am';

interface ChatInputPlusMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
  fileInputRef: RefObject<HTMLInputElement>;
  activeChannel: ColonyChannel | null;
  onStartVoiceNote: () => void;
  onOpenCreateThreadModal?: () => void;
  onOpenPoll: () => void;
  onOpenApps: () => void;
  onOpenMention: () => void;
  onQuickSchedule: (preset: QuickSchedulePreset) => void;
  onOpenCustomSchedule: () => void;
  onShareLocation?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ChatInputPlusMenu({
  open,
  onOpenChange,
  currentUser,
  requireAuth,
  fileInputRef,
  activeChannel,
  onStartVoiceNote,
  onOpenCreateThreadModal,
  onOpenPoll,
  onOpenApps,
  onOpenMention,
  onQuickSchedule,
  onOpenCustomSchedule,
  onShareLocation,
  t,
}: ChatInputPlusMenuProps) {
  return (
    <DropdownMenu
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen && !currentUser && requireAuth) {
          requireAuth(
            () => onOpenChange(true),
            t('Lampiran & Alat'),
            t('Masuk ke Anticeil untuk mengirim lampiran file, polling, dan agenda.'),
          );
          return;
        }
        onOpenChange(nextOpen);
      }}
    >
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="size-7 rounded-full bg-background dark:bg-muted text-foreground/80 hover:text-foreground hover:bg-background/90 flex items-center justify-center shrink-0 transition-all border border-border/80 shadow-xs cursor-pointer mb-1"
          title={t('Aksi Pesan (Upload, Thread, Poll, Apps, Schedule)')}
        >
          <Plus className="size-4 stroke-[2.5]" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={10}
        className="w-56 p-1.5 rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl backdrop-blur-md overflow-visible"
      >
        <DropdownMenuItem
          onClick={() => {
            fileInputRef.current?.click();
            onOpenChange(false);
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <Upload className="size-4 shrink-0" />
          <span>{t('Upload a File')}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => {
            onStartVoiceNote();
            onOpenChange(false);
          }}
          disabled={!activeChannel}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <Mic className="size-4 shrink-0" />
          <span>{t('Voice Message')}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => {
            onOpenCreateThreadModal?.();
            onOpenChange(false);
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <MessageSquarePlus className="size-4 shrink-0" />
          <span>{t('Create Thread')}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => {
            onOpenPoll();
            onOpenChange(false);
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <BarChart2 className="size-4 shrink-0" />
          <span>{t('Create Poll')}</span>
        </DropdownMenuItem>

        {onShareLocation && (
          <DropdownMenuItem
            onClick={() => {
              onShareLocation();
              onOpenChange(false);
            }}
            disabled={!activeChannel}
            className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
          >
            <MapPin className="size-4 shrink-0" />
            <span>{t('Bagikan Lokasi')}</span>
          </DropdownMenuItem>
        )}

        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            onOpenChange(false);
            onOpenApps();
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <LayoutGrid className="size-4 shrink-0" />
          <span>{t('Use Apps')}</span>
        </DropdownMenuItem>

        <DropdownMenuItem
          onClick={() => {
            onOpenMention();
            onOpenChange(false);
          }}
          className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold"
        >
          <AtSign className="size-4 shrink-0" />
          <span>{t('Mention (@)')}</span>
        </DropdownMenuItem>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2.5 px-3 py-2 rounded-lg cursor-pointer text-xs font-semibold">
            <CalendarPlus className="size-4 shrink-0" />
            <span>{t('Schedule Message')}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent
            sideOffset={8}
            alignOffset={-4}
            className="w-52 p-1.5 rounded-xl border border-border bg-popover text-popover-foreground shadow-2xl backdrop-blur-md z-50 overflow-visible"
          >
            <DropdownMenuItem
              onClick={() => onQuickSchedule('tomorrow-9am')}
              className="px-3 py-2 rounded-lg cursor-pointer text-xs font-medium"
            >
              {t('Tomorrow at 9:00am')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onQuickSchedule('tomorrow-1pm')}
              className="px-3 py-2 rounded-lg cursor-pointer text-xs font-medium"
            >
              {t('Tomorrow at 1:00pm')}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onQuickSchedule('monday-9am')}
              className="px-3 py-2 rounded-lg cursor-pointer text-xs font-medium"
            >
              {t('Monday at 9:00am')}
            </DropdownMenuItem>
            <DropdownMenuSeparator className="my-1" />
            <DropdownMenuItem
              onClick={() => {
                onOpenCustomSchedule();
                onOpenChange(false);
              }}
              className="px-3 py-2 rounded-lg cursor-pointer text-xs font-medium"
            >
              {t('Custom...')}
            </DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export type { ChatInputPlusMenuProps, QuickSchedulePreset };
