import { Hash } from 'lucide-react';
import {
  SettingsCard,
  SettingsCheckbox,
  SettingsChoiceCard,
} from '@/shared/ui/settings-ui';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { cn } from '@/shared/utils/index';
import type { ColonyChannel, ColonyOnboardingQuestion } from '@/features/chat/domain/entities/chat-types';

interface OnboardingFeatureShowcaseProps {
  colonyName: string;
  welcomeMessage: string;
  channels: ColonyChannel[];
  startingChannels: string[];
  toggleStartingChannel: (channelId: string) => void;
  questions: ColonyOnboardingQuestion[];
  t: (key: string, params?: Record<string, any>) => string;
  tx: (key: string, params?: Record<string, any>) => string;
}

export function OnboardingFeatureShowcase({
  colonyName,
  welcomeMessage,
  channels,
  startingChannels,
  toggleStartingChannel,
  questions,
  t,
  tx,
}: OnboardingFeatureShowcaseProps) {
  return (
    <div className="space-y-12 pt-4">
      {/* Feature 1: Questions & Roles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Visual Mockup Card */}
        <SettingsCard padding="lg" className="space-y-3">
          <span className="text-xs font-bold text-foreground block">
            {questions[0]?.title || t('What do you want to do in this colony?')}
          </span>
          <div className="space-y-2">
            <SettingsChoiceCard selected className="p-2.5 flex items-center justify-between">
              <span className="text-xs text-foreground font-medium">
                {questions[0]?.options?.[0]?.label || t('📚 Diskusi dan belajar bersama rekan')}
              </span>
              <span className="size-4 rounded-full border border-primary text-primary flex items-center justify-center text-xss">
                ✓
              </span>
            </SettingsChoiceCard>
            <SettingsChoiceCard className="p-2.5 flex items-center justify-between">
              <span className="text-xs text-foreground/80 font-medium">
                {questions[0]?.options?.[1]?.label || t('🎮 Main bareng dan ngobrol santai')}
              </span>
              <span className="size-4 rounded-full border border-border" />
            </SettingsChoiceCard>
          </div>
          <p className="text-xss text-muted-foreground pt-1">
            {t('Opsi ini otomatis membuka saluran terkait bagi anggota baru.')}
          </p>
        </SettingsCard>

        {/* Copy description */}
        <div className="space-y-2">
          <h3 className="text-base font-bold text-foreground">
            {t('Bantu anggota memilih saluran dan minat favorit')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'Buat pertanyaan kustom dan biarkan anggota memilih preferensinya saat pertama kali masuk. Praktis dan memberikan sambutan yang personal.'
            )}
          </p>
        </div>
      </div>

      {/* Feature 2: Welcome Message & Guide */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Copy description */}
        <div className="space-y-2 order-2 md:order-1">
          <h3 className="text-base font-bold text-foreground">
            {t('Sapa setiap anggota baru dengan pesan hangat')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'Tulis pesan sambutan langsung dari pemilik atau tim moderator colony Anda, lengkap dengan panduan orientasi.'
            )}
          </p>
        </div>

        {/* Visual Mockup Card */}
        <SettingsCard padding="lg" className="space-y-3.5 order-1 md:order-2">
          <div className="flex items-start gap-3">
            <CommunityAvatar
              name={colonyName}
              size={34}
              className="shrink-0 rounded-full"
            />
            <div className="space-y-1 min-w-0">
              <span className="text-xs font-bold text-foreground block">
                {tx('{{colony}} Admin 👑', { colony: colonyName })}
              </span>
              <p className="text-xs text-foreground/90 leading-relaxed bg-transparent p-3 rounded-xl border border-border">
                {welcomeMessage}
              </p>
            </div>
          </div>
        </SettingsCard>
      </div>

      {/* Feature 3: Choose starting channels */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
        {/* Visual Mockup Card */}
        <SettingsCard padding="lg" className="space-y-2">
          {channels.slice(0, 4).map((c) => {
            const isChecked = startingChannels.includes(c.id);
            return (
              <div
                key={c.id}
                onClick={() => toggleStartingChannel(c.id)}
                className={cn(
                  'flex items-center justify-between p-2.5 rounded-xl border bg-transparent transition-colors cursor-pointer',
                  isChecked ? 'border-primary/60' : 'border-border hover:border-foreground/40'
                )}
              >
                <div className="flex items-center gap-2">
                  <Hash className="w-3.5 h-3.5 text-muted-foreground" />
                  <span className="text-xs text-foreground font-medium">
                    {c.name}
                  </span>
                </div>
                <SettingsCheckbox
                  checked={isChecked}
                  onCheckedChange={() => toggleStartingChannel(c.id)}
                />
              </div>
            );
          })}
        </SettingsCard>

        {/* Copy description */}
        <div className="space-y-2">
          <h3 className="text-base font-bold text-foreground">
            {t('Tentukan saluran pembuka bagi anggota baru')}
          </h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t(
              'Hindari anggota baru merasa kewalahan dengan puluhan saluran. Tampilkan saluran penting terlebih dahulu!'
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
