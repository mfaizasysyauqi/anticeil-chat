import { useState, useEffect, useRef } from 'react';
import {
  SettingsPageHeader,
  SettingsButton,
} from '@/shared/ui/settings-ui';
import { toast } from 'sonner';
import { colonyApi } from '@/features/chat/data/datasources/chat-api';
import type { Colony, ColonySound } from '@/features/chat/domain/entities/chat-types';
import { playSynthesizedSound } from '@/features/colony-settings/presentation/components/tabs/soundboard/play-synthesized-sound';
import { SoundboardGrid } from '@/features/colony-settings/presentation/components/tabs/soundboard/soundboard-grid';

interface SoundboardTabProps {
  activeColony: Colony;
  onUpdateColony: (colonyId: string, updates: Partial<Colony>) => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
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
          <span className="text-2xs text-muted-foreground">
            {48 - allSounds.length} {t('slots remaining')}
          </span>
        </div>

        <SoundboardGrid
          allSounds={allSounds}
          playingSoundId={playingSoundId}
          editingSoundId={editingSoundId}
          editingSoundName={editingSoundName}
          setEditingSoundName={setEditingSoundName}
          setEditingSoundId={setEditingSoundId}
          onPlay={handlePlay}
          onRename={handleRenameSound}
          onDelete={handleDeleteSound}
          t={t}
        />
      </div>
    </div>
  );
}
