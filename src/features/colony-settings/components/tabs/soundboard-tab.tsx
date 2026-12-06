import React, { useState, useEffect, useRef } from 'react';
import { Volume2, Play, Pause, Trash2, Pencil, Check, X } from 'lucide-react';
import {
  SettingsPageHeader,
  SettingsButton,
  SettingsInput,
} from '@/components/ui/settings-ui';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { colonyApi } from '@/chat/chat-api';
import type { Colony, ColonySound } from '@/chat/chat-types';

interface SoundboardTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

// Built-in synthesized web audio sound effects for instant interactive playback
function playSynthesizedSound(type: string) {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;

    if (type === 'airhorn') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(466.16, now); // Bb4
      osc.frequency.setValueAtTime(466.16, now + 0.15);
      osc.frequency.setValueAtTime(466.16, now + 0.3);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
      osc.start(now);
      osc.stop(now + 0.5);
    } else if (type === 'quack') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(150, now + 0.25);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.25);
    } else if (type === 'tada') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.1); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.2); // G5
      osc.frequency.setValueAtTime(1046.5, now + 0.3); // C6
      gain.gain.setValueAtTime(0.25, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.6);
    } else if (type === 'bonk') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.2);
      gain.gain.setValueAtTime(0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.2);
      osc.start(now);
      osc.stop(now + 0.2);
    } else if (type === 'ding') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1200, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.8);
      osc.start(now);
      osc.stop(now + 0.8);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(440, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  } catch (err) {
    console.error('Audio synthesis error', err);
  }
}

export function SoundboardTab({
  activeColony,
  onUpdateColony,
  t,
}: SoundboardTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [sounds, setSounds] = useState<ColonySound[]>(
    activeColony.sounds || [],
  );
  const [playingSoundId, setPlayingSoundId] = useState<string | null>(null);
  const [editingSoundId, setEditingSoundId] = useState<string | null>(null);
  const [editingSoundName, setEditingSoundName] = useState('');

  // Load soundboard items from backend on mount
  useEffect(() => {
    let isMounted = true;
    const loadSounds = async () => {
      try {
        const res = await colonyApi.getServerSounds(activeColony.id);
        if (isMounted && Array.isArray(res) && res.length > 0) {
          setSounds(res.filter((s) => !String(s.id).startsWith('def_')));
        }
      } catch {}
    };
    loadSounds();
    return () => {
      isMounted = false;
    };
  }, [activeColony.id]);

  // Default server community sounds
  const defaultSounds: ColonySound[] = [
    { id: 'def_airhorn', name: 'Airhorn', emoji: '🎺' },
    { id: 'def_quack', name: 'Quack', emoji: '🦆' },
    { id: 'def_tada', name: 'Tada 🎉', emoji: '🎉' },
    { id: 'def_bonk', name: 'Bonk', emoji: '💥' },
    { id: 'def_ding', name: 'Bell Ding', emoji: '🔔' },
  ];

  const handleUploadSound = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (file.size > 5 * 1024 * 1024) {
      toast.error(t('Ukuran file audio maksimal 5 MB.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = e.target?.result as string;
      if (url) {
        const rawName = file.name.split('.')[0] || 'sound';
        const cleanName = rawName.replace(/[^a-zA-Z0-9_ -]/g, '').slice(0, 32);
        try {
          const created = await colonyApi.addServerSound(activeColony.id, {
            name: cleanName,
            emoji: '🔊',
            url,
            soundType: 'audio',
            volume: 1.0,
          });
          if (!created) {
            toast.error(t('Gagal mengunggah suara ke server.'));
            return;
          }
          const next = [...sounds, created];
          setSounds(next);
          await onUpdateColony(activeColony.id, { sounds: next });
          toast.success(t('Suara "{{name}}" berhasil diunggah! 🎵', { name: created.name }));
        } catch {
          toast.error(t('Gagal mengunggah suara ke server.'));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePlay = async (sound: ColonySound) => {
    setPlayingSoundId(sound.id);

    // Play locally
    if (sound.url) {
      const audio = new Audio(sound.url);
      audio.play().catch(() => {});
      audio.onended = () => setPlayingSoundId(null);
    } else {
      if (sound.id.includes('airhorn')) playSynthesizedSound('airhorn');
      else if (sound.id.includes('quack')) playSynthesizedSound('quack');
      else if (sound.id.includes('tada')) playSynthesizedSound('tada');
      else if (sound.id.includes('bonk')) playSynthesizedSound('bonk');
      else if (sound.id.includes('ding')) playSynthesizedSound('ding');
      else playSynthesizedSound('default');

      setTimeout(() => setPlayingSoundId(null), 600);
    }

    // Broadcast in real-time to active colony / voice participants
    try {
      await colonyApi.playServerSound(activeColony.id, sound.id, {
        name: sound.name,
        emoji: sound.emoji,
        url: sound.url,
        soundType: sound.soundType,
        volume: sound.volume,
      });
    } catch {}
  };

  const handleRenameSound = async (snd: ColonySound) => {
    const clean = editingSoundName.replace(/[^a-zA-Z0-9_ -]/g, '').trim().slice(0, 32);
    if (!clean) {
      toast.error(t('Nama suara tidak boleh kosong.'));
      return;
    }
    try {
      await colonyApi.updateServerSound(activeColony.id, snd.id, { name: clean });
      const next = sounds.map((s) => (s.id === snd.id ? { ...s, name: clean } : s));
      setSounds(next);
      await onUpdateColony(activeColony.id, { sounds: next });
      setEditingSoundId(null);
      toast.success(t('Suara diubah menjadi "{{value}}".', { value: clean }));
    } catch {
      toast.error(t('Gagal mengubah nama suara.'));
    }
  };

  const handleDeleteSound = async (snd: ColonySound) => {
    try {
      await colonyApi.deleteServerSound(activeColony.id, snd.id);
      const next = sounds.filter((s) => s.id !== snd.id);
      setSounds(next);
      await onUpdateColony(activeColony.id, { sounds: next });
      toast.success(t('Suara "{{name}}" dihapus.', { name: snd.name }));
    } catch {
      toast.error(t('Gagal menghapus suara.'));
    }
  };

  const allSounds = [...defaultSounds, ...sounds];

  return (
    <div className="w-full space-y-6">
      {/* Hidden Audio File Input */}
      <input
        type="file"
        ref={fileInputRef}
        accept="audio/mp3,audio/wav,audio/ogg,audio/m4a"
        onChange={(e) => {
          handleUploadSound(e.target.files);
          e.target.value = '';
        }}
        className="hidden"
      />

      <SettingsPageHeader
        title={t('Soundboard')}
        description={t(
          'Upload custom sound reactions that anyone in this colony can use. Nectar members will be able to access these sounds in any colony on Anticeil.',
        )}
        actions={
          allSounds.length > 0 && (
            <SettingsButton
              variant="primary"
              size="default"
              onClick={() => fileInputRef.current?.click()}
            >
              {t('Upload Sound')}
            </SettingsButton>
          )
        }
      />

      <div className="border-b border-border/60" />

      {/* Sounds Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
          <span>
            {t('SOUNDS')} ({allSounds.length}/48)
          </span>
          <span className="text-[11px] text-muted-foreground">
            {48 - allSounds.length} {t('slots remaining')}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {allSounds.map((snd) => {
            const isPlaying = playingSoundId === snd.id;
            const isCustom = !snd.id.startsWith('def_');

            return (
              <div
                key={snd.id}
                className={cn(
                  'flex items-center justify-between p-3 rounded-xl border bg-transparent transition-colors group',
                  isPlaying
                    ? 'border-primary ring-1 ring-primary/40'
                    : 'border-border hover:border-foreground/45',
                )}
              >
                <div
                  onClick={() => handlePlay(snd)}
                  className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer"
                >
                  <div className="size-10 rounded-xl border border-border bg-transparent flex items-center justify-center text-xl shrink-0 group-hover:scale-105 transition-transform">
                    {snd.emoji || '🔊'}
                  </div>

                  <div className="min-w-0 flex-1">
                    {editingSoundId === snd.id ? (
                      <div
                        className="flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <SettingsInput
                          value={editingSoundName}
                          onChange={(e) => setEditingSoundName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleRenameSound(snd);
                            if (e.key === 'Escape') setEditingSoundId(null);
                          }}
                          className="h-7 text-xs w-36"
                          autoFocus
                        />
                        <SettingsButton
                          variant="outline"
                          size="icon-sm"
                          onClick={() => void handleRenameSound(snd)}
                          title={t('Simpan')}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </SettingsButton>
                        <SettingsButton
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setEditingSoundId(null)}
                          title={t('Batal')}
                        >
                          <X className="w-3.5 h-3.5" />
                        </SettingsButton>
                      </div>
                    ) : (
                      <>
                        <span className="text-xs font-bold text-foreground block truncate">
                          {snd.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                          <Volume2 className="w-3 h-3" />
                          {isPlaying ? (
                            <span className="text-primary font-semibold">
                              {t('Playing...')}
                            </span>
                          ) : (
                            <span>{t('Click to play')}</span>
                          )}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 pl-2">
                  <SettingsButton
                    variant={isPlaying ? 'primary' : 'outline'}
                    size="icon"
                    onClick={() => handlePlay(snd)}
                    title={t('Putar Suara')}
                  >
                    {isPlaying ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                  </SettingsButton>

                  {isCustom && (
                    <>
                      <SettingsButton
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingSoundId(snd.id);
                          setEditingSoundName(snd.name);
                        }}
                        title={t('Ubah Nama Suara')}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </SettingsButton>
                      <SettingsButton
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteSound(snd)}
                        className="hover:text-destructive hover:border-destructive/40"
                        title={t('Hapus Suara')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </SettingsButton>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
