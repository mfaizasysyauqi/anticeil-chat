import React, { useState, useRef, useMemo, useEffect } from 'react';
import { Smile, CheckCircle2, ImagePlus, Trash2, Loader2, Gem, Lock } from 'lucide-react';
import { uploadMediaToR2, isAnimatedGifUrl } from '@/lib/upload';
import { cn } from '@/lib/utils';
import { resolveCssVarHex } from '@/lib/color-utils';
import { ColonyCard } from '@/features/colonies/components/colony-card';
import {
  SettingsPageHeader,
  SettingsField,
  SettingsInput,
  SettingsTextarea,
  SettingsButton,
  SettingsBadge,
} from '@/components/ui/settings-ui';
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
  const boostTier = activeColony?.boostTier || 0;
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
    return hexMatch ? `#${hexMatch[1]}` : resolveCssVarHex('--muted-foreground');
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
          if (boostTier < 1) {
            toast.info(
              t('Upload gambar banner Profil Colony membutuhkan Colony Boost Level 1. Level 0 gratis menggunakan warna atau preset gradien.'),
            );
            e.target.value = '';
            return;
          }
          if (file.size > 5 * 1024 * 1024) {
            toast.error(t('Ukuran file maksimal 5 MB.'));
            return;
          }
          const isGif = isAnimatedGifUrl(file.name) || file.type === 'image/gif';
          if (isGif && boostTier < 2) {
            toast.error(
              t('Banner animasi (GIF) pada Profil Colony membutuhkan Colony Boost Level 2.'),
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
          <SettingsPageHeader
            title={t('Colony Profile')}
            description={t(
              'Sesuaikan tampilan kartu Profil Colony Anda di daftar Colony, Explore, dan pesan Saluran Pengumuman.',
            )}
          />

          {/* Name Field */}
          <SettingsField label={t('Name')}>
            <SettingsInput
              value={serverSettingsEditName}
              onChange={(e) => setServerSettingsEditName(e.target.value)}
              placeholder={t('Contoh: Komunitas Anticeil')}
              className="h-10 text-sm"
            />
          </SettingsField>

          {/* Icon Field */}
          <SettingsField
            label={t('Icon')}
            hint={t('We recommend an image of at least 512x512.')}
          >
            <div>
              <SettingsButton
                variant="primary"
                size="default"
                onClick={() => serverIconFileInputRef.current?.click()}
              >
                {t('Change Colony Icon')}
              </SettingsButton>
            </div>
          </SettingsField>

          <div className="border-b border-border/60" />

          {/* Banner Field (Level 0: Color/Gradient; LVL 1: Static Image; LVL 2: GIF) */}
          <SettingsField
            label={t('Banner')}
            hint={t('Level 0 gratis: pilih warna solid atau preset gradien. Upload gambar banner statis terbuka di Boost Level 1 • Animasi GIF di Boost Level 2.')}
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <SettingsBadge tone="primary" className="font-extrabold">
                  <Gem className="w-3 h-3" />
                  LVL 1
                </SettingsBadge>
                <SettingsBadge tone="warning" className="font-bold">
                  GIF: LVL 2
                </SettingsBadge>
                <span className="text-[11px] text-muted-foreground">
                  {boostTier >= 1
                    ? t('Upload gambar aktif untuk Profil & Explore Colony')
                    : t('Level 0 hanya menggunakan pilihan warna & preset gradien')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {boostTier >= 1 ? (
                  <SettingsButton
                    variant="primary"
                    size="default"
                    onClick={() => serverBannerFileInputRef.current?.click()}
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    {bannerUrl ? t('Ganti Gambar Banner') : t('Unggah Gambar Banner')}
                  </SettingsButton>
                ) : (
                  <SettingsButton
                    variant="outline"
                    size="default"
                    onClick={() =>
                      toast.info(
                        t('Upload gambar banner Profil Colony membutuhkan Colony Boost Level 1. Di Level 0 Anda dapat memilih warna atau preset gradien.'),
                      )
                    }
                  >
                    <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                    {t('Unggah Gambar (Boost LVL 1)')}
                  </SettingsButton>
                )}
                {bannerUrl && (
                  <SettingsButton
                    variant="destructive"
                    size="default"
                    onClick={() => {
                      setPendingBannerFile(null);
                      setBannerUrl('');
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    {t('Hapus Banner')}
                  </SettingsButton>
                )}
                <label className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-border bg-transparent cursor-pointer hover:border-foreground/45 transition-colors">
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
                    placeholder={resolveCssVarHex('--muted-foreground')}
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
                        'h-12 rounded-xl transition-all relative overflow-hidden border cursor-pointer group bg-gradient-to-br',
                        b.cls,
                        isSelected
                          ? 'border-primary ring-2 ring-primary/60 scale-105'
                          : 'border-border/50 hover:border-foreground/50 hover:scale-105',
                      )}
                      title={b.name}
                    >
                      {isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center bg-scrim/35">
                          <CheckCircle2 className="w-4 h-4 text-scrim-foreground drop-shadow" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </SettingsField>

          {/* Traits Field (Up to 5) */}
          <SettingsField
            label={t('Traits')}
            hint={t("Add up to 5 traits to show off your colony's interests and personality.")}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[0, 1, 2, 3, 4].map((idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-transparent focus-within:border-primary transition-colors"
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
          </SettingsField>

          <div className="border-b border-border/60" />

          {/* Description Field */}
          <SettingsField
            label={t('Description')}
            hint={t('How did your colony get started? Why should people join?')}
          >
            <SettingsTextarea
              value={serverSettingsEditDesc}
              onChange={(e) => setServerSettingsEditDesc(e.target.value)}
              placeholder={t('Tell the world a bit about this colony.')}
              rows={3}
              className="min-h-[90px] leading-relaxed"
            />
          </SettingsField>

          {/* Footer Save & Cancel Buttons */}
          <div className="pt-4 flex items-center gap-3">
            <SettingsButton
              variant="primary"
              size="default"
              disabled={isSaving}
              className="px-5"
              onClick={async () => {
                setIsSaving(true);
                try {
                  let finalBannerUrl = bannerUrl;
                  if (pendingBannerFile) {
                    const uploaded = await uploadMediaToR2(pendingBannerFile, undefined, {
                      scope: 'colony',
                      colonyId: activeColony.id,
                    });
                    if (uploaded.url) {
                      finalBannerUrl = uploaded.url;
                    }
                  }
                  const cleanedTraits = traits.filter((t) => t && t.trim().length > 0);
                  const bannerChanged = Boolean(pendingBannerFile) || (finalBannerUrl || '') !== (activeColony.bannerUrl || '');
                  await onUpdateColony(activeColony.id, {
                    name: serverSettingsEditName,
                    description: serverSettingsEditDesc,
                    color: selectedGradientId === 'custom' ? serverSettingsEditColor : activeGradient.cls,
                    iconUrl: serverSettingsEditIconUrl || undefined,
                    ...(bannerChanged ? { bannerUrl: finalBannerUrl || '' } : {}),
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
            </SettingsButton>
            <SettingsButton
              variant="outline"
              size="default"
              disabled={isSaving}
              onClick={() => {
                setPendingBannerFile(null);
                onClose();
              }}
            >
              {t('Batal')}
            </SettingsButton>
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
              bannerUrl: boostTier >= 1 ? bannerUrl || undefined : undefined,
              tags: traits.filter((tr) => tr && tr.trim()).map((tr) => tr.trim()),
              onlineCount: onlineMembersCount,
              membersCount: members.length > 0 ? members.length : 1,
            }}
            isJoined={true}
            onOpen={() => {
              if (boostTier >= 1) {
                serverBannerFileInputRef.current?.click();
              } else {
                toast.info(t('Pilih warna atau preset gradien di sebelah kiri (upload gambar banner terbuka di Boost Level 1).'));
              }
            }}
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
