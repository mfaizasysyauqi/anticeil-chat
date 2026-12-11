import type { Dispatch, SetStateAction } from 'react';
import { Plus, Tag, X } from 'lucide-react';
import {
  SettingsBadge,
  SettingsButton,
  SettingsField,
  SettingsInput,
} from '@/shared/ui/settings-ui';

interface ColonyTagsCategoryTagsProps {
  currentTags: string[];
  newTagInput: string;
  setNewTagInput: Dispatch<SetStateAction<string>>;
  onAddTag: () => void;
  onRemoveTag: (tag: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyTagsCategoryTags({
  currentTags,
  newTagInput,
  setNewTagInput,
  onAddTag,
  onRemoveTag,
  t,
}: ColonyTagsCategoryTagsProps) {
  return (
    <SettingsField
      label={t('Tag Kategori Colony')}
      hint={t('Tag ini membantu pengguna menemukan colony Anda di menu Eksplorasi Komunitas.')}
    >
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Tag className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <SettingsInput
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  onAddTag();
                }
              }}
              placeholder={t('contoh: gaming, ai, dev, musik...')}
              className="pl-8"
            />
          </div>
          <SettingsButton
            variant="primary"
            size="default"
            onClick={onAddTag}
          >
            <Plus className="w-3.5 h-3.5" />
            {t('Tambah Tag')}
          </SettingsButton>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {currentTags.map((tVal) => (
            <SettingsBadge
              key={tVal}
              tone="primary"
              className="rounded-lg px-2.5 py-1 text-xs gap-1.5"
            >
              <span>#{tVal}</span>
              <button
                type="button"
                onClick={() => onRemoveTag(tVal)}
                className="text-primary/70 hover:text-primary transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </SettingsBadge>
          ))}
        </div>
      </div>
    </SettingsField>
  );
}
