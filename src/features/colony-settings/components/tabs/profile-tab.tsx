import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Camera, Smile, CheckCircle2, ImagePlus, Trash2, Loader2 } from 'lucide-react';
import { uploadMediaToR2 } from '@/lib/upload';
import { cn } from '@/lib/utils';
import { ColonyCard } from '@/features/colonies/components/colony-card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import type { Colony, ColonyMember } from '@/chat/chat-types';

interface ProfileTabProps {
  activeColony: Colony;
  members: ColonyMember[];
  serverTags: string[];
  serverSettingsEditName: string;
  setServerSettingsEditName: (val: string) => void;
  serverSettingsEditDesc: string;
  setServerSettingsEditDesc: (val: string) => void;
  serverSettingsEditColor: string;
  setServerSettingsEditColor: (val: string) => void;
  serverSettingsEditIconUrl: string;
  setServerSettingsEditIconUrl: (val: string) => void;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  onClose: () => void;
  t: (key: string) => string;
}

export function ProfileTab({
  activeColony,
  members,
  serverTags,
  serverSettingsEditName,
  setServerSettingsEditName,
  serverSettingsEditDesc,
  setServerSettingsEditDesc,
  serverSettingsEditColor,
  setServerSettingsEditColor,
  serverSettingsEditIconUrl,
  setServerSettingsEditIconUrl,
  onUpdateColony,
  onClose,
  t,
}: ProfileTabProps) {
  const serverIconFileInputRef = useRef<HTMLInputElement | null>(null);
  const serverBannerFileInputRef = useRef<HTMLInputElement | null>(null);
  const [bannerUrl, setBannerUrl] = useState<string>(activeColony?.bannerUrl || '');
  const [pendingBannerFile, setPendingBannerFile] = useState<File | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (bannerUrl.startsWith('blob:')) {
        URL.revokeObjectURL(bannerUrl);
      }
    };
  }, [bannerUrl]);

  // 10 Preset Banner Gradients (Matching Discord Screenshots)
  const bannerGradients = useMemo(
    () => [
      { id: 'dark', name: 'Dark Noir', cls: 'from-[#111214] via-[#1a1b1e] to-[#2b2d31]' },
      { id: 'pink', name: 'Electric Pink', cls: 'from-[#f43f5e] via-[#e11d48] to-[#be123c]' },
      { id: 'red', name: 'Crimson Ember', cls: 'from-[#ef4444] via-[#dc2626] to-[#b91c1c]' },
      { id: 'orange', name: 'Sunset Orange', cls: 'from-[#f97316] via-[#ea580c] to-[#c2410c]' },
      { id: 'yellow', name: 'Warm Gold', cls: 'from-[#eab308] via-[#ca8a04] to-[#a16207]' },
      { id: 'purple', name: 'Mystic Purple', cls: 'from-[#a855f7] via-[#9333ea] to-[#7e22ce]' },
      { id: 'blue', name: 'Ocean Sky', cls: 'from-[#0ea5e9] via-[#0284c7] to-[#0369a1]' },
      { id: 'teal', name: 'Turquoise Mint', cls: 'from-[#14b8a6] via-[#0d9488] to-[#0f766e]' },
      { id: 'green', name: 'Olive Forest', cls: 'from-[#84cc16] via-[#65a30d] to-[#4d7c0f]' },
      { id: 'gray', name: 'Monochrome Steel', cls: 'from-[#64748b] via-[#475569] to-[#334155]' },
    ],
    [],
  );

  const [selectedGradientId, setSelectedGradientId] = useState<string>(() => {
    if (serverSettingsEditColor && serverSettingsEditColor.startsWith('#')) return 'custom';
    const match = bannerGradients.find((b) => b.cls === serverSettingsEditColor);
    return match ? match.id : 'dark';
  });

  const resolvedBannerHex = useMemo(() => {
    if (serverSettingsEditColor && /^#[0-9a-fA-F]{6}$/.test(serverSettingsEditColor)) {
      return serverSettingsEditColor;
    }
    const hexMatch = (serverSettingsEditColor || '').match(/#([0-9a-fA-F]{6})/);
    return hexMatch ? `#${hexMatch[1]}` : '#5c4d44';
  }, [serverSettingsEditColor]);

  // Up to 5 Traits
  const [traits, setTraits] = useState<string[]>(() => {
    if (serverTags && serverTags.length > 0) {
      return [...serverTags].slice(0, 5);
    }
    return ['Gaming', 'Hangout'];
  });

  const onlineMembersCount = useMemo(() => {
    return members.filter((m) => m.status === 'online').length;
  }, [members]);

  const activeGradient = useMemo(() => {
    return (
      bannerGradients.find((b) => b.id === selectedGradientId) ||
      bannerGradients[0]
    );
  }, [bannerGradients, selectedGradientId]);

  return (
    <div className="w-full">
      {/* Hidden File Input for Server Settings Icon Upload */}
      <input
        type="file"
        ref={serverIconFileInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) {
            toast.error(t('Ukuran file maksimal 5 MB.'));
            return;
          }
          const reader = new FileReader();
          reader.onload = (event) => {
            const res = event.target?.result as string;
            if (res) {
              setServerSettingsEditIconUrl(res);
              toast.success(
                t(
                  'Foto colony berhasil dimuat! Klik "Simpan Perubahan" untuk menerapkan.',
                ),
              );
            }
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }}
        accept="image/*"
        className="hidden"
      />
      {/* Hidden File Input for Server Banner Upload */}
      <input
        type="file"
        ref={serverBannerFileInputRef}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 5 * 1024 * 1024) {
            toast.error(t('Ukuran file maksimal 5 MB.'));
            return;
          }
          const isGif =
            file.type === 'image/gif' || file.name.toLowerCase().endsWith('.gif');
          if (isGif && (activeColony?.boostTier || 0) < 2) {
            toast.error(
              t('Banner animasi (GIF) membutuhkan Colony Boost Level 2.'),
            );
            e.target.value = '';
            return;
          }
          const previewUrl = URL.createObjectURL(file);
          setPendingBannerFile(file);
          setBannerUrl(previewUrl);
          toast.success(
            t(
              'Preview banner dimuat! Klik "Simpan Perubahan" untuk mengunggah dan menerapkan.',
            ),
          );
          e.target.value = '';
        }}
        accept="image/*"
        className="hidden"
      />

      {/* Main 2-Column Discord Layout */}
      <div className="w-full flex flex-col lg:flex-row gap-8 items-start justify-between">
        {/* LEFT COLUMN: EDIT FORM */}
        <div className="flex-1 min-w-0 space-y-6 w-full">
          {/* Header */}
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {t('Colony Profile')}
            </h2>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              {t(
                'Customize how your colony appears in invite links and, if enabled, in Colony Discovery and Announcement Channel messages',
              )}
            </p>
          </div>

          {/* Name Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Name')}
            </label>
            <Input
              value={serverSettingsEditName}
              onChange={(e) => setServerSettingsEditName(e.target.value)}
              placeholder="e.g. zmsta's colony"
              className="h-10 text-sm bg-muted/40 border-border/80 text-foreground"
            />
          </div>

          {/* Icon Field */}
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Icon')}
            </label>
            <div className="text-xs text-muted-foreground">
              {t('We recommend an image of at least 512x512.')}
            </div>
            <Button
              type="button"
              onClick={() => serverIconFileInputRef.current?.click()}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold px-4 h-9 rounded-lg cursor-pointer"
            >
              {t('Change Colony Icon')}
            </Button>
          </div>

          <div className="border-b border-border/50 my-6" />

          {/* Banner Field (Upload Image + 10 Swatches) */}
          <div className="space-y-3">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground block">
              {t('Banner')}
            </label>
            <div className="text-xs text-muted-foreground">
              {t('Unggah gambar banner (disarankan 960x540 / rasio 16:9) untuk kartu colony & invite. Gambar statis gratis • Animasi GIF membutuhkan Boost Level 2.')}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                onClick={() => serverBannerFileInputRef.current?.click()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold px-4 h-9 rounded-lg cursor-pointer gap-1.5"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                {bannerUrl ? t('Ganti Gambar Banner') : t('Unggah Gambar Banner')}
              </Button>
              {bannerUrl && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setPendingBannerFile(null);
                    setBannerUrl('');
                  }}
                  className="text-xs font-semibold px-3 h-9 rounded-lg cursor-pointer gap-1.5 text-destructive hover:text-destructive"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t('Hapus Banner')}
                </Button>
              )}
              <label className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-border/60 bg-background/60 cursor-pointer hover:border-border transition-colors">
                <input
                  type="color"
                  value={resolvedBannerHex}
                  onChange={(e) => {
                    setSelectedGradientId('custom');
                    setServerSettingsEditColor(e.target.value);
                  }}
                  aria-label={t('Pilih Warna Banner Kustom')}
                  className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer"
                />
                <input
                  type="text"
                  value={selectedGradientId === 'custom' ? serverSettingsEditColor : resolvedBannerHex}
                  onChange={(e) => {
                    setSelectedGradientId('custom');
                    setServerSettingsEditColor(e.target.value);
                  }}
                  placeholder="#5c4d44"
                  maxLength={9}
                  className="w-20 bg-transparent text-xs font-mono text-foreground focus:outline-none"
                />
              </label>
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {bannerGradients.map((b) => {
                const isSelected = selectedGradientId === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => {
                      setSelectedGradientId(b.id);
                      setServerSettingsEditColor(b.cls);
                    }}
                    className={cn(
                      'h-12 rounded-xl transition-all relative overflow-hidden border cursor-pointer group shadow-sm bg-gradient-to-br',
                      b.cls,
                      isSelected
                        ? 'border-white ring-2 ring-primary scale-105'
                        : 'border-white/10 hover:border-white/40 hover:scale-105',
                    )}
                    title={b.name}
                  >
                    {isSelected && (
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <CheckCircle2 className="w-4 h-4 text-white drop-shadow" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Traits Field (Up to 5) */}
          <div className="space-y-2.5">
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('Traits')}
              </label>
              <div className="text-xs text-muted-foreground mt-0.5">
                {t(
                  "Add up to 5 traits to show off your colony's interests and personality.",
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-card focus-within:border-primary transition-colors"
                >
                  <Smile className="w-4 h-4 text-muted-foreground shrink-0" />
                  <input
                    type="text"
                    placeholder={t('Add a trait...')}
                    value={traits[idx] || ''}
                    onChange={(e) => {
                      const next = [...traits];
                      next[idx] = e.target.value;
                      setTraits(next);
                    }}
                    className="text-xs bg-transparent border-none text-foreground placeholder:text-muted-foreground/50 focus:outline-none w-full"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="border-b border-border/50 my-6" />

          {/* Description Field */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Description')}
            </label>
            <div className="text-xs text-muted-foreground mb-1.5">
              {t('How did your colony get started? Why should people join?')}
            </div>
            <textarea
              value={serverSettingsEditDesc}
              onChange={(e) => setServerSettingsEditDesc(e.target.value)}
              placeholder={t('Tell the world a bit about this colony.')}
              rows={3}
              className="w-full text-xs text-foreground bg-card border border-border rounded-xl p-3 focus:outline-none focus:border-primary min-h-[90px] resize-none leading-relaxed"
            />
          </div>

          {/* Footer Save & Cancel Buttons */}
          <div className="pt-4 flex items-center gap-3">
            <Button
              disabled={isSaving}
              className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs px-5 h-9 rounded-lg font-semibold cursor-pointer gap-1.5"
              onClick={async () => {
                setIsSaving(true);
                try {
                  let finalBannerUrl = bannerUrl;
                  if (pendingBannerFile) {
                    const uploaded = await uploadMediaToR2(pendingBannerFile);
                    if (uploaded.url) {
                      finalBannerUrl = uploaded.url;
                    }
                  }
                  const cleanedTraits = traits.filter((t) => t && t.trim().length > 0);
                  await onUpdateColony(activeColony.id, {
                    name: serverSettingsEditName,
                    description: serverSettingsEditDesc,
                    color: selectedGradientId === 'custom' ? serverSettingsEditColor : activeGradient.cls,
                    iconUrl: serverSettingsEditIconUrl || undefined,
                    bannerUrl: finalBannerUrl || '',
                    tags: cleanedTraits,
                  } as any);
                  toast.success(t('Profil colony berhasil diperbarui! ✅'));
                  onClose();
                } catch {
                  toast.error(t('Gagal menyimpan perubahan profil colony.'));
                } finally {
                  setIsSaving(false);
                }
              }}
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isSaving ? t('Menyimpan...') : t('Simpan Perubahan')}
            </Button>
            <Button
              variant="outline"
              disabled={isSaving}
              onClick={() => {
                setPendingBannerFile(null);
                onClose();
              }}
              className="text-xs h-9 px-4 rounded-lg cursor-pointer"
            >
              {t('Batal')}
            </Button>
          </div>
        </div>

        {/* RIGHT COLUMN: LIVE COLONY CARD PREVIEW */}
        <div className="w-full sm:w-80 shrink-0 sticky top-2">
          {/* Live Actual ColonyCard Preview */}
          <ColonyCard
            colony={{
              ...activeColony,
              name: serverSettingsEditName || activeColony?.name || 'Colony',
              description: serverSettingsEditDesc || activeColony?.description,
              iconUrl: serverSettingsEditIconUrl || undefined,
              color: selectedGradientId === 'custom' ? serverSettingsEditColor : activeGradient.cls,
              bannerUrl: bannerUrl || undefined,
              tags: traits.filter((tr) => tr && tr.trim()).map((tr) => tr.trim()),
              onlineCount: onlineMembersCount,
              membersCount: members.length > 0 ? members.length : 1,
            }}
            isJoined={true}
            onOpen={() => serverBannerFileInputRef.current?.click()}
            className="w-full"
          />
          <p className="text-[11px] text-muted-foreground mt-2 text-center">
            {t('Pratinjau langsung sesuai tampilan card di halaman Colony')}
          </p>
        </div>
      </div>
    </div>
  );
}
