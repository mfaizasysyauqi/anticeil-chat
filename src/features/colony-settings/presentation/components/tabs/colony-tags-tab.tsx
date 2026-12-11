import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  Info,
  Gem,
} from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsBanner,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { resolveCssVarHex } from '@/shared/utils/color';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import {
  ALL_TAG_BADGES,
  TAG_COLOR_OPTIONS,
  type ServerTagBadge,
} from '@/features/colony-settings/presentation/components/tabs/colony-tags-badges';
import { ColonyTagsAppearanceFields } from '@/features/colony-settings/presentation/components/tabs/colony-tags/colony-tags-appearance-fields';
import { ColonyTagsCategoryTags } from '@/features/colony-settings/presentation/components/tabs/colony-tags/colony-tags-category-tags';
import { ColonyTagsPreview } from '@/features/colony-settings/presentation/components/tabs/colony-tags/colony-tags-preview';

export type { ServerTagBadge };

interface ColonyTagsTabProps {
  activeColony: Colony;
  serverTags: string[];
  setServerTags: React.Dispatch<React.SetStateAction<string[]>>;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onNavigateSection?: (section: string) => void;
  onClose?: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function ColonyTagsTab({
  activeColony,
  serverTags: _serverTags,
  setServerTags,
  onUpdateColony,
  onNavigateSection,
  onClose,
  t,
}: ColonyTagsTabProps) {
  const colorPickerInputRef = useRef<HTMLInputElement | null>(null);

  const allBadges = ALL_TAG_BADGES;
  const colorOptions = TAG_COLOR_OPTIONS;

  // Initial tag state from activeColony
  const initialTag = activeColony.serverTag;
  const [tagName, setTagName] = useState<string>(initialTag?.name || 'ATLA');
  const [selectedBadgeId, setSelectedBadgeId] = useState<string>(
    initialTag?.badge || 'sword',
  );
  const [selectedColor, setSelectedColor] = useState<string>(
    () => initialTag?.color || resolveCssVarHex('--accent-teal'),
  );
  const [showAllBadges, setShowAllBadges] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Colony category tags state
  const [currentTags, setCurrentTags] = useState<string[]>(
    activeColony.tags && activeColony.tags.length > 0 ? activeColony.tags : ['komunitas']
  );
  const [newTagInput, setNewTagInput] = useState('');

  // Fetch live tag on mount
  useEffect(() => {
    colonyApi.getColonyTag(activeColony.id).then((tag) => {
      if (tag) {
        if (tag.name) setTagName(tag.name);
        if (tag.badge) setSelectedBadgeId(tag.badge);
        if (tag.color) setSelectedColor(tag.color);
      }
    }).catch(() => {});
  }, [activeColony.id]);

  // Active badge object
  const activeBadge = useMemo(() => {
    return (
      allBadges.find((b) => b.id === selectedBadgeId) ||
      allBadges[1] /* sword */
    );
  }, [allBadges, selectedBadgeId]);

  // Badges to display (10 initially, all when expanded)
  const visibleBadges = useMemo(() => {
    return showAllBadges ? allBadges : allBadges.slice(0, 10);
  }, [allBadges, showAllBadges]);

  const handleAddTag = () => {
    const val = newTagInput.trim().toLowerCase().replace(/^#/, '');
    if (!val) return;
    if (currentTags.includes(val)) {
      toast.info(t('Tag ini sudah ditambahkan.'));
      return;
    }
    if (currentTags.length >= 8) {
      toast.error(t('Maksimal 8 tag per colony.'));
      return;
    }
    const updated = [...currentTags, val];
    setCurrentTags(updated);
    setServerTags(updated);
    setNewTagInput('');
  };

  const handleRemoveTag = (tagToRemove: string) => {
    const updated = currentTags.filter((t) => t !== tagToRemove);
    setCurrentTags(updated);
    setServerTags(updated);
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const tagPayload = {
        name: tagName.trim() || 'ATLA',
        badge: selectedBadgeId,
        color: selectedColor,
      };
      await colonyApi.updateColonyTag(activeColony.id, tagPayload);
      await onUpdateColony(activeColony.id, {
        serverTag: tagPayload,
        tags: currentTags,
      } as any);
      toast.success(t('Colony Tag & Lencana berhasil disimpan! 🎉'));
      onClose?.();
    } catch {
      toast.error(t('Gagal menyimpan colony tag'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="w-full text-foreground">
      {/* Hidden Color Picker for custom color */}
      <input
        type="color"
        ref={colorPickerInputRef}
        value={/^#[0-9a-fA-F]{6}$/.test(selectedColor) ? selectedColor : resolveCssVarHex('--accent-teal')}
        onChange={(e) => setSelectedColor(e.target.value)}
        className="hidden"
      />

      <div className="w-full flex flex-col lg:flex-row gap-8 items-start justify-between">
        {/* LEFT COLUMN: CONTROLS */}
        <div className="flex-1 min-w-0 space-y-6 w-full">
          <SettingsPageHeader
            title={t('Colony Tag & Badges')}
            badge={
              <SettingsBadge tone="primary" className="uppercase tracking-wider">
                {t('Identity')}
              </SettingsBadge>
            }
            description={t(
              'Buat tag dan lencana unik yang dapat disematkan di samping nama anggota komunitas Anda dalam obrolan chat!'
            )}
          />

          <SettingsBanner tone="info" icon={<Info className="w-4 h-4" />}>
            <span>
              {t(
                'Tag dan lencana colony akan terlihat di samping profil anggota ketika mereka mengirim pesan di colony ini.'
              )}{' '}
            </span>
            <button
              type="button"
              onClick={() => onNavigateSection?.('profile')}
              className="text-primary hover:underline font-semibold cursor-pointer ml-1"
            >
              {t('Edit Profil Colony')}
            </button>
          </SettingsBanner>

          {/* Unlock with Boosting Pill Button */}
          <div>
            <SettingsButton
              variant="primary"
              size="default"
              onClick={() => {
                onNavigateSection?.('boost');
                toast.info(t('Colony Tag memerlukan Colony Boost Level 2.'));
              }}
              className="rounded-full px-5"
            >
              <Gem className="w-4 h-4" />
              <span>{t('Unlocked via Colony Boost Level 2')}</span>
            </SettingsButton>
          </div>

          <ColonyTagsAppearanceFields
            tagName={tagName}
            setTagName={setTagName}
            activeBadge={activeBadge}
            selectedColor={selectedColor}
            setSelectedColor={setSelectedColor}
            visibleBadges={visibleBadges}
            selectedBadgeId={selectedBadgeId}
            setSelectedBadgeId={setSelectedBadgeId}
            showAllBadges={showAllBadges}
            setShowAllBadges={setShowAllBadges}
            colorOptions={colorOptions}
            colorPickerInputRef={colorPickerInputRef}
            t={t}
          />

          <ColonyTagsCategoryTags
            currentTags={currentTags}
            newTagInput={newTagInput}
            setNewTagInput={setNewTagInput}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            t={t}
          />

          {/* Action Buttons */}
          <div className="pt-4 flex items-center gap-3">
            <SettingsButton
              variant="primary"
              size="default"
              onClick={handleSave}
              disabled={isSaving}
              className="px-5"
            >
              {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
            </SettingsButton>
            {onClose && (
              <SettingsButton
                variant="outline"
                size="default"
                onClick={onClose}
              >
                {t('Batal')}
              </SettingsButton>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE CHAT PREVIEW */}
        <ColonyTagsPreview
          activeBadge={activeBadge}
          selectedColor={selectedColor}
          tagName={tagName}
          t={t}
        />
      </div>
    </div>
  );
}
