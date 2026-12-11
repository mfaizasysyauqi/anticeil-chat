import type { Dispatch, SetStateAction } from 'react';
import {
  Send,
  Sparkles,
} from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import {
  SettingsButton,
  SettingsFormDropdown,
  SettingsListCard,
  SettingsListRow,
  SettingsSectionTitle,
} from '@/shared/ui/settings-ui';
import type { ColonyChannel } from '@/features/chat/domain/entities/chat-types';

interface AnalyticsSystemMessagesSectionProps {
  sendWelcomeMessage: boolean;
  setSendWelcomeMessage: Dispatch<SetStateAction<boolean>>;
  replyWelcomeSticker: boolean;
  setReplyWelcomeSticker: Dispatch<SetStateAction<boolean>>;
  sendBoostMessage: boolean;
  setSendBoostMessage: Dispatch<SetStateAction<boolean>>;
  sendSetupTips: boolean;
  setSendSetupTips: Dispatch<SetStateAction<boolean>>;
  systemChannelId: string;
  setSystemChannelId: Dispatch<SetStateAction<string>>;
  textChannels: ColonyChannel[];
  isTestingMsg: string | null;
  handleSendTestSystemMessage: (kind: 'welcome' | 'boost' | 'tips') => Promise<void>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AnalyticsSystemMessagesSection({
  sendWelcomeMessage,
  setSendWelcomeMessage,
  replyWelcomeSticker,
  setReplyWelcomeSticker,
  sendBoostMessage,
  setSendBoostMessage,
  sendSetupTips,
  setSendSetupTips,
  systemChannelId,
  setSystemChannelId,
  textChannels,
  isTestingMsg,
  handleSendTestSystemMessage,
  t,
}: AnalyticsSystemMessagesSectionProps) {
  return (
    <div className="space-y-4">
      <SettingsSectionTitle
        title={t('System Messages')}
        description={t('Configure system event messages sent to your colony.')}
      />

      <SettingsListCard>
        <SettingsListRow className="py-3">
          <span className="text-xs text-foreground font-medium">
            {t('Send a random welcome message when someone joins this colony.')}
          </span>
          <Switch
            checked={sendWelcomeMessage}
            onCheckedChange={setSendWelcomeMessage}
          />
        </SettingsListRow>

        <SettingsListRow className="py-3">
          <span className="text-xs text-foreground font-medium">
            {t('Prompt members to reply to welcome messages with a sticker.')}
          </span>
          <Switch
            checked={replyWelcomeSticker}
            onCheckedChange={setReplyWelcomeSticker}
          />
        </SettingsListRow>

        <SettingsListRow className="py-3">
          <span className="text-xs text-foreground font-medium">
            {t('Send a message when someone boosts this colony.')}
          </span>
          <Switch
            checked={sendBoostMessage}
            onCheckedChange={setSendBoostMessage}
          />
        </SettingsListRow>

        <SettingsListRow className="py-3">
          <span className="text-xs text-foreground font-medium">
            {t('Send helpful tips for colony setup.')}
          </span>
          <Switch
            checked={sendSetupTips}
            onCheckedChange={setSendSetupTips}
          />
        </SettingsListRow>
      </SettingsListCard>

      {/* System Messages Channel Dropdown + Test Dispatch */}
      <div className="pt-1 space-y-2.5">
        <SettingsFormDropdown
          label={t('System Messages Channel')}
          description={t('This is the channel we send system event messages to.')}
          value={systemChannelId}
          onChange={(val) => setSystemChannelId(val)}
          options={
            textChannels.length > 0
              ? textChannels.map((ch) => ({
                  value: ch.id,
                  label: `# ${ch.name}${ch.description ? ` — ${ch.description}` : ''}`,
                }))
              : [{ value: '', label: '# general' }]
          }
        />
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-2xs text-muted-foreground mr-1">
            {t('Uji kirim ke saluran ini:')}
          </span>
          {(
            [
              { kind: 'welcome', label: t('Pesan Sambutan') },
              { kind: 'boost', label: t('Pesan Boost') },
              { kind: 'tips', label: t('Tips Pengaturan') },
            ] as const
          ).map((btn) => (
            <SettingsButton
              key={btn.kind}
              variant="outline"
              size="xs"
              disabled={Boolean(isTestingMsg)}
              onClick={() => void handleSendTestSystemMessage(btn.kind)}
              className="h-7 gap-1.5 text-2xs"
            >
              {btn.kind === 'boost' ? (
                <Sparkles className="w-3 h-3 text-accent-pink-text" />
              ) : (
                <Send className="w-3 h-3 text-primary" />
              )}
              <span>{btn.label}</span>
            </SettingsButton>
          ))}
        </div>
      </div>
    </div>
  );
}
