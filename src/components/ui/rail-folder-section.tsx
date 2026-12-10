import React, { useState, useEffect, useCallback } from 'react';
import { Folder, ChevronDown, ChevronRight, Pencil, Check, X, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { PageSectionHeader } from '@/components/ui/page-section-header';
import { cn } from '@/lib/utils';

export interface RailFolderItem {
  id: string;
  name?: string;
  color?: string;
  itemIds: string[];
  expanded?: boolean;
}

export function useRailFolders(storageKey: string, eventName: string) {
  const [folders, setFolders] = useState<RailFolderItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [collapsedSectionIds, setCollapsedSectionIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const handleChanged = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setFolders(e.detail);
      } else {
        try {
          const raw = localStorage.getItem(storageKey);
          const parsed = raw ? JSON.parse(raw) : [];
          setFolders(Array.isArray(parsed) ? parsed : []);
        } catch {}
      }
    };
    window.addEventListener(eventName, handleChanged);
    window.addEventListener('storage', handleChanged);
    return () => {
      window.removeEventListener(eventName, handleChanged);
      window.removeEventListener('storage', handleChanged);
    };
  }, [storageKey, eventName]);

  const toggleCollapse = useCallback((folderId: string) => {
    setCollapsedSectionIds((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  }, []);

  const saveFolderName = useCallback(
    (folderId: string, newName: string) => {
      const trimmed = newName.trim();
      if (!trimmed) return;
      setFolders((prev) => {
        const updated = prev.map((f) =>
          f.id === folderId ? { ...f, name: trimmed } : f,
        );
        try {
          localStorage.setItem(storageKey, JSON.stringify(updated));
          window.dispatchEvent(new CustomEvent(eventName, { detail: updated }));
        } catch {}
        return updated;
      });
    },
    [storageKey, eventName],
  );

  return {
    folders,
    collapsedSectionIds,
    toggleCollapse,
    saveFolderName,
  };
}

export function useRecentItemIds(
  storageKey: string,
  eventName: string,
  maxItems = 10,
) {
  const [recentIds, setRecentIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, maxItems) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setRecentIds(Array.isArray(parsed) ? parsed.slice(0, maxItems) : []);
    } catch {
      setRecentIds([]);
    }
    const handleUpdated = (e: any) => {
      if (Array.isArray(e?.detail)) {
        setRecentIds(e.detail.slice(0, maxItems));
      }
    };
    window.addEventListener(eventName, handleUpdated);
    return () => window.removeEventListener(eventName, handleUpdated);
  }, [storageKey, eventName, maxItems]);

  const recordRecent = useCallback(
    (id: string) => {
      if (!id) return;
      setRecentIds((prev) => {
        const next = [id, ...prev.filter((item) => item !== id)].slice(0, maxItems);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent(eventName, { detail: next }));
        } catch {}
        return next;
      });
    },
    [storageKey, eventName, maxItems],
  );

  const removeRecent = useCallback(
    (id: string) => {
      setRecentIds((prev) => {
        const next = prev.filter((item) => item !== id);
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent(eventName, { detail: next }));
        } catch {}
        return next;
      });
    },
    [storageKey, eventName],
  );

  return { recentIds, recordRecent, removeRecent };
}

export interface FolderSectionHeaderProps {
  folder: RailFolderItem;
  count: number;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  onRename: (newName: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function FolderSectionHeader({
  folder,
  count,
  isCollapsed,
  onToggleCollapse,
  onRename,
  t,
}: FolderSectionHeaderProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(folder.name || '');

  return (
    <div className="flex items-center gap-2 group/sec">
      {isEditing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (draft.trim()) onRename(draft);
            setIsEditing(false);
          }}
          className="flex items-center gap-1.5"
        >
          <Folder className="w-4 h-4 text-primary fill-primary/25 shrink-0" />
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('Nama folder...')}
            autoFocus
            className="h-6 w-44 text-xs px-2 py-0.5"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                setIsEditing(false);
              }
            }}
          />
          <button
            type="submit"
            title={t('Simpan')}
            className="p-1 rounded hover:bg-muted text-primary transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsEditing(false)}
            title={t('Batal')}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      ) : (
        <>
          <button
            type="button"
            onClick={onToggleCollapse}
            className="flex items-center gap-2 text-left group cursor-pointer"
          >
            <Folder className="w-4 h-4 text-primary fill-primary/25 shrink-0" />
            <span className="text-xs font-bold uppercase tracking-wider text-foreground group-hover:text-primary transition-colors">
              {folder.name || t('Folder')}
            </span>
            <span className="text-[11px] font-semibold text-muted-foreground">
              ({count})
            </span>
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setDraft(folder.name || '');
              setIsEditing(true);
            }}
            title={t('Ubah Nama Folder')}
            aria-label={t('Ubah Nama Folder')}
            className="p-1 rounded hover:bg-muted text-muted-foreground hover:text-foreground opacity-0 group-hover/sec:opacity-100 transition-opacity cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
          </button>
        </>
      )}
    </div>
  );
}

export interface RecentStripItem<T = any> {
  id: string;
  label: React.ReactNode;
  tooltip?: string;
  data: T;
  renderIcon: () => React.ReactNode;
}

export interface RecentItemsStripProps<T = any> {
  title: string;
  description: string;
  items: RecentStripItem<T>[];
  onSelect: (item: T) => void;
  onRemove: (id: string) => void;
  removeTitle: string;
  variant?: 'circle' | 'squircle';
}

export function RecentItemsStrip<T>({
  title,
  description,
  items,
  onSelect,
  onRemove,
  removeTitle,
  variant = 'circle',
}: RecentItemsStripProps<T>) {
  if (items.length === 0) return null;

  return (
    <div className="space-y-3">
      <PageSectionHeader
        icon={Clock}
        title={title}
        count={items.length}
        description={description}
      />
      <div className="flex items-center gap-3 overflow-x-auto no-scrollbar py-1 touch-pan-x">
        {items.map((item) => (
          <Tooltip key={item.id} delayDuration={150}>
            <TooltipTrigger asChild>
              <div
                role="button"
                tabIndex={0}
                onClick={() => onSelect(item.data)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(item.data);
                  }
                }}
                className="group relative flex flex-col items-center gap-1.5 w-[72px] shrink-0 cursor-pointer focus:outline-hidden"
              >
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove(item.id);
                  }}
                  className="absolute -top-1 right-1 z-10 w-4 h-4 rounded-full bg-background/90 border border-border text-muted-foreground hover:text-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-xs"
                  title={removeTitle}
                  aria-label={removeTitle}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
                <div className={cn(
                  'size-14 border border-border/80 bg-card/80 group-hover:border-primary/50 group-hover:scale-105 transition-all flex items-center justify-center overflow-hidden shadow-xs',
                  variant === 'squircle' ? 'rounded-[14px]' : 'rounded-full',
                )}>
                  {item.renderIcon()}
                </div>
                <span className="text-[11px] font-medium text-foreground/90 group-hover:text-foreground truncate w-full text-center">
                  {item.label}
                </span>
              </div>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-xs">
              {item.tooltip || item.label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </div>
  );
}
