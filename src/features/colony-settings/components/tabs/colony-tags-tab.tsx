import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Info,
  Pipette,
  Gem,
  Tag,
  Plus,
  X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  SettingsPageHeader,
  SettingsBadge,
  SettingsBanner,
  SettingsButton,
  SettingsField,
  SettingsInput,
  SettingsCard,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { resolveCssVarHex } from '@/lib/color-utils';
import type { Colony } from '@/chat/chat-types';
import { colonyApi } from '@/features/colonies/api/colonies-api';
import {
  ALL_TAG_BADGES,
  TAG_COLOR_OPTIONS,
  type ServerTagBadge,
} from './colony-tags-badges';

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

          {/* Choose Name Section */}
          <SettingsField
            label={t('Nama Colony Tag')}
            action={
              <span className="text-[11px] text-muted-foreground">
                {t('Maksimal 4 karakter huruf & angka.')}
              </span>
            }
          >
            <div className="relative flex items-center bg-transparent border border-border rounded-lg px-3.5 h-11 focus-within:border-primary transition-colors">
              <div className="mr-3 flex items-center justify-center shrink-0">
                {activeBadge.icon(selectedColor, 'w-5 h-5')}
              </div>
              <input
                type="text"
                value={tagName}
                maxLength={4}
                onChange={(e) => {
                  const cleaned = e.target.value
                    .replace(/[^a-zA-Z0-9]/g, '')
                    .slice(0, 4)
                    .toUpperCase();
                  setTagName(cleaned);
                }}
                placeholder="ATLA"
                className="bg-transparent text-sm font-bold tracking-wider text-foreground placeholder:text-muted-foreground/40 focus:outline-none w-full uppercase"
              />
            </div>
          </SettingsField>

          <SettingsBanner icon={<Info className="w-4 h-4 text-muted-foreground" />}>
            {t(
              'Mengubah Colony Tag akan secara otomatis memperbarui lencana pada semua anggota komunitas.'
            )}
          </SettingsBanner>

          {/* Choose Badge Section */}
          <SettingsField
            label={t('Pilih Ikon Lencana (Badge)')}
            hint={t('Pilih simbol visual yang mewakili identitas komunitas Anda.')}
          >
            <div className="grid grid-cols-5 gap-2.5">
              {visibleBadges.map((badge) => {
                const isSelected = selectedBadgeId === badge.id;
                return (
                  <button
                    key={badge.id}
                    type="button"
                    onClick={() => setSelectedBadgeId(badge.id)}
                    className={cn(
                      'h-14 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
                      isSelected
                        ? 'border-primary ring-1 ring-primary/50 scale-105'
                        : 'border-border hover:border-foreground/45',
                    )}
                    title={badge.name}
                  >
                    {badge.icon(
                      isSelected ? selectedColor : 'var(--muted-foreground)',
                      'w-6 h-6 transition-transform',
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setShowAllBadges((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-semibold pt-1 transition-colors cursor-pointer"
            >
              <span>{showAllBadges ? t('Tampilkan lebih sedikit') : t('Tampilkan semua lencana')}</span>
              {showAllBadges ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </SettingsField>

          {/* Choose Color Section */}
          <SettingsField label={t('Pilih Warna Lencana & Tag')}>
            <div className="grid grid-cols-5 gap-2.5">
              {colorOptions.map((c) => {
                const isSelected =
                  selectedColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedColor(c.hex)}
                    className={cn(
                      'h-12 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
                      isSelected
                        ? 'border-primary ring-1 ring-primary/50 scale-105'
                        : 'border-border hover:border-foreground/45',
                    )}
                    title={c.name}
                  >
                    {activeBadge.icon(c.hex, 'w-5 h-5')}
                  </button>
                );
              })}

              {/* Custom Pipette Eyedropper */}
              <button
                type="button"
                onClick={() => colorPickerInputRef.current?.click()}
                className={cn(
                  'h-12 rounded-xl flex items-center justify-center border bg-transparent transition-all cursor-pointer',
                  !colorOptions.some(
                    (c) => c.hex.toLowerCase() === selectedColor.toLowerCase(),
                  )
                    ? 'border-primary ring-1 ring-primary/50 scale-105'
                    : 'border-border hover:border-foreground/45',
                )}
                title={t('Pilih Warna Kustom')}
              >
                <Pipette className="w-4 h-4 text-muted-foreground hover:text-foreground" />
              </button>
            </div>
          </SettingsField>

          {/* Colony Category Tags */}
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
                        handleAddTag();
                      }
                    }}
                    placeholder={t('contoh: gaming, ai, dev, musik...')}
                    className="pl-8"
                  />
                </div>
                <SettingsButton
                  variant="primary"
                  size="default"
                  onClick={handleAddTag}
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
                      onClick={() => handleRemoveTag(tVal)}
                      className="text-primary/70 hover:text-primary transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </SettingsBadge>
                ))}
              </div>
            </div>
          </SettingsField>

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
        <div className="w-full sm:w-80 shrink-0 sticky top-2">
          <SettingsCard padding="md" className="rounded-2xl overflow-hidden">
            <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-3 px-1">
              {t('Pratinjau Obrolan Live')}
            </div>

            <div className="space-y-4">
              {/* Message 1: Roka */}
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-full border border-destructive/50 bg-transparent flex items-center justify-center text-xs font-bold text-destructive shrink-0">
                  🐱
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold text-destructive">Roka</span>
                    <span className="text-[10px] text-muted-foreground">14:20</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {t('anyone down for aram')}
                  </div>
                </div>
              </div>

              {/* Message 2: hongo */}
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-full border border-success/50 bg-transparent flex items-center justify-center text-xs font-bold text-success shrink-0">
                  🐸
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold text-success">hongo</span>
                    <span className="text-[10px] text-muted-foreground">14:21</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {t('count me in')}
                  </div>
                </div>
              </div>

              {/* Message 3: Lily (WITH SERVER TAG) */}
              <div className="flex items-start gap-3 p-2 -mx-1.5 rounded-xl border border-primary/40 bg-transparent">
                <div className="relative shrink-0">
                  <div className="size-9 rounded-full border-2 border-primary bg-transparent flex items-center justify-center text-xs font-bold text-primary">
                    🐰
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-extrabold text-primary">Lily</span>

                    {/* LIVE SERVER TAG BADGE */}
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[5px] bg-transparent border border-border text-[10px] font-bold">
                      {activeBadge.icon(selectedColor, 'w-3.5 h-3.5')}
                      <span
                        className="tracking-wider uppercase font-black"
                        style={{ color: selectedColor }}
                      >
                        {tagName || t('TAG')}
                      </span>
                    </span>

                    <span className="text-[10px] text-muted-foreground ml-auto">14:22</span>
                  </div>
                  <div className="text-xs text-foreground font-medium mt-0.5">
                    {t('check out our new server tag!')}
                  </div>
                </div>
              </div>

              {/* Message 4: sharon */}
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-full border border-border bg-transparent flex items-center justify-center text-xs font-bold text-foreground shrink-0">
                  🦊
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-xs font-bold text-foreground">sharon</span>
                    <span className="text-[10px] text-muted-foreground">14:22</span>
                  </div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {t('woah look at that badge!')}
                  </div>
                </div>
              </div>
            </div>
          </SettingsCard>
        </div>
      </div>
    </div>
  );
}
