import { SURFACE_STYLES } from '@/core/theme/design-tokens';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

export function SystemDefaultKeybindsSection() {
  const { t } = useTranslation();
  return (
            <div id="system-default-keybinds" className="scroll-mt-6 space-y-6 pt-6">
              <div>
                <h2 className="text-xl font-bold text-foreground">{t('Default Keybinds')}</h2>
              </div>

              {/* Show Keyboard Shortcuts List */}
              <div className={cn('flex items-center justify-between p-3.5', SURFACE_STYLES.CARD_SETTING)}>
                <span className="text-xs font-bold text-foreground">
                  {t('Show Keyboard Shortcuts List')}
                </span>
                <kbd className={cn(SURFACE_STYLES.KBD_KEY, 'px-2.5 py-1 text-2xs')}>
                  CTRL /
                </kbd>
              </div>

              {[
                {
                  title: 'Messages',
                  subtitle: 'These shortcuts work when focused on a message.',
                  rows: [
                    { action: 'Edit Message', key: 'E' },
                    { action: 'Delete Message', key: 'BACKSPACE' },
                    { action: 'Pin Message', key: 'P' },
                    { action: 'Add Reaction', key: '+' },
                    { action: 'Reply', key: 'R' },
                    { action: 'Forward Message', key: 'F' },
                    { action: 'Speak Message', key: 'S' },
                    { action: 'Copy Text', key: 'CTRL C' },
                    { action: 'Mark Unread', key: 'ALT ENTER' },
                    { action: 'Focus text area', key: 'ESC' },
                  ],
                },
                {
                  title: 'Navigation',
                  rows: [
                    { action: 'Navigate between colonies', key: 'CTRL ALT ↑  /  ↓' },
                    { action: 'Navigate between channels', key: 'ALT ↑  /  ↓' },
                    { action: 'Navigate forward and backward in page history', key: 'ALT ←  /  →' },
                    { action: 'Navigate between unread channels', key: 'ALT SHIFT ↑  /  ↓' },
                    { action: 'Navigate between unread channels with mentions', key: 'CTRL SHIFT ALT ↑  /  ↓' },
                    { action: 'Navigate to current call', key: 'CTRL SHIFT ALT V' },
                    { action: 'Toggle between last colony and DMs', key: 'CTRL ALT →' },
                    { action: 'Toggle QuickSwitcher', key: 'CTRL K' },
                    { action: 'Create or join a colony', key: 'CTRL SHIFT N' },
                  ],
                },
                {
                  title: 'Drag and Drop',
                  subtitle: 'These shortcuts work when focused on a draggable item',
                  rows: [
                    { action: 'Start Drag and Drop', key: 'CTRL D' },
                    { action: 'Move', key: '↑  /  ↓' },
                    { action: 'Drop item', key: 'SPACEBAR  /  ENTER' },
                    { action: 'Cancel', key: 'ESC' },
                  ],
                },
                {
                  title: 'Chat',
                  rows: [
                    { action: 'Mark colony read', key: 'SHIFT ESC' },
                    { action: 'Mark channel as read', key: 'ESC' },
                    { action: 'Create a private group', key: 'CTRL SHIFT T' },
                    { action: 'Create a thread', key: 'CTRL SHIFT ALT N' },
                    { action: 'Toggle pins popout', key: 'CTRL P' },
                    { action: 'Toggle inbox popout', key: 'CTRL I' },
                    { action: 'Mark top inbox channel read', key: 'CTRL SHIFT E' },
                    { action: 'Toggle channel member list or voice text chat', key: 'CTRL U' },
                    { action: 'Toggle emoji picker', key: 'CTRL E' },
                    { action: 'Toggle GIF picker', key: 'CTRL G' },
                    { action: 'Toggle sticker picker', key: 'CTRL S' },
                    { action: 'Scroll chat up or down', key: 'PAGE UP  /  PAGE DOWN' },
                    { action: 'Jump to oldest unread message', key: 'SHIFT PAGE UP' },
                    { action: 'Focus text area', key: 'ANY KEY' },
                    { action: 'Record a voice message', key: 'ALT R' },
                    { action: 'Upload a file', key: 'CTRL SHIFT U' },
                    { action: 'Copy channel link', key: 'CTRL SHIFT L' },
                  ],
                },
                {
                  title: 'Voice and Video',
                  rows: [
                    { action: 'Toggle mute', key: 'CTRL SHIFT M' },
                    { action: 'Toggle deafen', key: 'CTRL SHIFT D' },
                    { action: 'Answer incoming call', key: 'CTRL ENTER' },
                    { action: 'Decline incoming call', key: 'ESC' },
                    { action: 'Start call in private message or group', key: "CTRL '" },
                    { action: 'Toggle soundboard', key: 'CTRL SHIFT B' },
                  ],
                },
                {
                  title: 'Miscellaneous',
                  rows: [
                    { action: 'Get help', key: 'CTRL SHIFT H' },
                    { action: 'Search', key: 'CTRL F' },
                    { action: 'Open context menu', key: 'SHIFT F10' },
                    { action: 'Listen to Lofi Beats with Atlas', key: 'CTRL ALT SHIFT W' },
                  ],
                },
              ].map((cat, idx) => (
                <div key={cat.title} className={cn('space-y-2', idx > 0 && 'pt-2')}>
                  <div className="text-xs font-bold text-foreground">{t(cat.title)}</div>
                  {cat.subtitle && (
                    <div className="text-2xs text-muted-foreground">{t(cat.subtitle)}</div>
                  )}
                  <div className={cn(SURFACE_STYLES.CARD_SETTING, 'divide-y divide-border/50 overflow-hidden')}>
                    {cat.rows.map((row, i) => (
                      <div key={i} className="p-3 flex items-center justify-between hover:bg-muted/40">
                        <span className="text-xs text-foreground font-medium">{t(row.action)}</span>
                        <kbd className={SURFACE_STYLES.KBD_KEY}>{row.key}</kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
  );
}
