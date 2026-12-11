import {
  Hash,
  Volume2,
  MessagesSquare,
  Smile,
  Lock,
  Columns3,
  Megaphone,
  Podcast,
} from 'lucide-react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Input } from '@/shared/ui/input';
import { Switch } from '@/shared/ui/switch';
import { cn } from '@/shared/utils/index';
import type { ColonyChannelType } from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';

interface CreateChannelDetailsProps {
  newChannelCategory: string;
  newChannelType: ColonyChannelType;
  setNewChannelType: (type: ColonyChannelType) => void;
  newChannelName: string;
  setNewChannelName: (name: string) => void;
  newChannelIsPrivate: boolean;
  setNewChannelIsPrivate: (isPrivate: boolean) => void;
  categories?: ColonyCategory[];
  targetCategoryId?: string;
  setTargetCategoryId?: (id: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CreateChannelDetails({
  newChannelType,
  setNewChannelType,
  newChannelName,
  setNewChannelName,
  newChannelIsPrivate,
  setNewChannelIsPrivate,
  categories,
  targetCategoryId,
  setTargetCategoryId,
  t,
}: CreateChannelDetailsProps) {
  const channelTypes = [
    {
      type: 'text' as const,
      icon: Hash,
      title: t('Text'),
      description: t('Send messages, images, GIFs, emoji, opinions, and puns'),
    },
    {
      type: 'voice' as const,
      icon: Volume2,
      title: t('Voice'),
      description: t('Hang out together with voice, video, and screen share'),
    },
    {
      type: 'forum' as const,
      icon: MessagesSquare,
      title: t('Forum'),
      description: t('Create a space for organized discussions'),
    },
    {
      type: 'kanban' as const,
      icon: Columns3,
      title: t('Kanban'),
      description: t('Manage tasks, workflows, and project progress together'),
    },
    {
      type: 'announcement' as const,
      icon: Megaphone,
      title: t('Announcement'),
      description: t('Important updates for people in and out of the colony'),
    },
    {
      type: 'stage' as const,
      icon: Podcast,
      title: t('Stage'),
      description: t('Host events, panels, and Q&As for an audience'),
    },
  ];

  return (
    <>
      {/* 1. CHANNEL TYPE */}
      <div>
        <label className="text-xss font-bold uppercase tracking-wider text-muted-foreground block mb-1.5">
          {t('CHANNEL TYPE')}
        </label>
        <div className="space-y-1.5">
          {channelTypes.map(({ type, icon: Icon, title, description }) => {
            const isSelected = newChannelType === type;
            return (
              <div
                key={type}
                onClick={() => setNewChannelType(type)}
                className={cn(
                  'flex items-center gap-2.5 p-2 sm:p-2.5 rounded-xl cursor-pointer transition-all border select-none',
                  isSelected
                    ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/40'
                    : 'bg-muted/40 border-border/50 hover:bg-muted/70 hover:border-border text-muted-foreground',
                )}
              >
                {/* Radio dot */}
                <div
                  className={cn(
                    'w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-muted-foreground/40',
                  )}
                >
                  {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-primary-foreground" />}
                </div>

                <Icon
                  className={cn(
                    'w-4 h-4 shrink-0 transition-colors',
                    isSelected ? 'text-primary' : 'text-muted-foreground',
                  )}
                />

                <div className="flex-1 min-w-0">
                  <div
                    className={cn(
                      'text-xs font-semibold leading-tight',
                      isSelected ? 'text-foreground' : 'text-foreground/90',
                    )}
                  >
                    {title}
                  </div>
                  <div className="text-2xs text-muted-foreground leading-tight truncate">
                    {description}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 1.5 CATEGORY SELECTION */}
      <div>
        <label className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block mb-1.5">
          {t('KATEGORI')}
        </label>
        <Select
          value={targetCategoryId || 'none'}
          onValueChange={(val) => setTargetCategoryId?.(val === 'none' ? '' : val)}
        >
          <SelectTrigger className="w-full bg-muted/40 hover:bg-muted/60 border border-border text-foreground rounded-lg h-9 px-3 text-xs focus:ring-1 focus:ring-primary shadow-xs">
            <SelectValue placeholder={t('Tanpa Kategori (Uncategorized)')} />
          </SelectTrigger>
          <SelectContent className="bg-card border-border text-foreground shadow-2xl rounded-xl z-[60]">
            <SelectItem value="none" className="text-xs focus:bg-accent focus:text-accent-foreground cursor-pointer">
              {t('Tanpa Kategori (Uncategorized)')}
            </SelectItem>
            {(categories || []).map((cat) => (
              <SelectItem
                key={cat.id}
                value={cat.id}
                className="text-xs focus:bg-accent focus:text-accent-foreground cursor-pointer"
              >
                {cat.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* 2. CHANNEL NAME */}
      <div>
        <label className="text-xss font-bold uppercase tracking-wider text-muted-foreground block mb-1.5">
          {t('CHANNEL NAME')}
        </label>
        <div className="relative">
          <div className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground">
            {newChannelType === 'text' && <Hash className="w-3.5 h-3.5" />}
            {newChannelType === 'voice' && <Volume2 className="w-3.5 h-3.5" />}
            {newChannelType === 'forum' && <MessagesSquare className="w-3.5 h-3.5" />}
            {newChannelType === 'kanban' && <Columns3 className="w-3.5 h-3.5" />}
            {newChannelType === 'announcement' && <Megaphone className="w-3.5 h-3.5" />}
            {newChannelType === 'stage' && <Podcast className="w-3.5 h-3.5" />}
          </div>
          <Input
            value={newChannelName}
            onChange={(e) => {
              const val = e.target.value;
              setNewChannelName(newChannelType === 'voice' ? val : val.toLowerCase().replace(/\s+/g, '-'));
            }}
            placeholder={newChannelType === 'stage' ? 'new-stage' : t('new-channel')}
            className="pl-8 pr-8 bg-muted/40 border border-border text-foreground placeholder:text-muted-foreground rounded-lg h-9 text-xs focus-visible:ring-1 focus-visible:ring-primary focus-visible:border-primary"
            required
          />
          <Smile className="w-3.5 h-3.5 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground/60 pointer-events-none" />
        </div>
      </div>

      {/* 3. PRIVATE CHANNEL SWITCH */}
      <div className="pt-2 border-t border-border/40">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-start gap-2">
            <Lock className="w-3.5 h-3.5 text-muted-foreground mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                {t('Private Channel')}
              </div>
              <p className="text-2xs text-muted-foreground leading-tight">
                {t('Only selected members and roles will be able to view this channel.')}
              </p>
            </div>
          </div>
          <Switch
            checked={newChannelIsPrivate}
            onCheckedChange={setNewChannelIsPrivate}
            className="data-[state=checked]:bg-primary"
          />
        </div>
      </div>
    </>
  );
}
