import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Switch } from '@/shared/ui/switch';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import { AppearanceChatBackgroundSection } from '@/shared/ui/user-settings/tabs/appearance/appearance-chat-background-section';
import type { AppearanceSettings } from '@/shared/api/user-settings/user-settings-api';

export interface AppearanceMessagesSectionProps {
  showMediaFromLinks: boolean;
  setShowMediaFromLinks: (v: boolean) => void;
  showMediaUploaded: boolean;
  setShowMediaUploaded: (v: boolean) => void;
  showEmbedsPreviews: boolean;
  setShowEmbedsPreviews: (v: boolean) => void;
  showEmojiReactions: boolean;
  setShowEmojiReactions: (v: boolean) => void;
  spoilerDisplay: 'click' | 'mod' | 'always';
  setSpoilerDisplay: (v: 'click' | 'mod' | 'always') => void;
  openThreadsSplitView: boolean;
  setOpenThreadsSplitView: (v: boolean) => void;
  showUserAvatars: boolean;
  setShowUserAvatars: (v: boolean) => void;
  showFavoritesServer: boolean;
  setShowFavoritesServer: (v: boolean) => void;
  persistAppearance: (partial: Partial<AppearanceSettings>) => void;
  onNavigateSection?: (section: string) => void;
}

export function AppearanceMessagesSection({
  showMediaFromLinks,
  setShowMediaFromLinks,
  showMediaUploaded,
  setShowMediaUploaded,
  showEmbedsPreviews,
  setShowEmbedsPreviews,
  showEmojiReactions,
  setShowEmojiReactions,
  spoilerDisplay,
  setSpoilerDisplay,
  openThreadsSplitView,
  setOpenThreadsSplitView,
  showUserAvatars,
  setShowUserAvatars,
  showFavoritesServer,
  setShowFavoritesServer,
  persistAppearance,
  onNavigateSection,
}: AppearanceMessagesSectionProps) {
  const { t } = useTranslation();

  return (
    <div id="appearance-messages" className="scroll-mt-6 space-y-6 pt-6">
      <div>
        <h2 className="text-xl font-bold text-foreground">{t('Messages')}</h2>
      </div>

      {/* Media display options */}
      <div className="space-y-3">
        <div className="text-2xs font-bold label-caps text-muted-foreground">
          {t('Show images, videos, and lolcats...')}
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-between py-1.5 border-b border-border/50">
            <div className="text-xs font-semibold text-foreground">{t('When posted as links to chat')}</div>
            <Switch
              checked={showMediaFromLinks}
              onCheckedChange={(val) => {
                setShowMediaFromLinks(val);
                persistAppearance({ showMediaFromLinks: val });
              }}
            />
          </div>
          <div className="flex items-center justify-between py-1.5 border-b border-border/50">
            <div className="text-xs font-semibold text-foreground">{t('When uploaded directly to Anticeil')}</div>
            <Switch
              checked={showMediaUploaded}
              onCheckedChange={(val) => {
                setShowMediaUploaded(val);
                persistAppearance({ showMediaUploaded: val });
              }}
            />
          </div>
        </div>
      </div>

      {/* Link previews & emoji reactions */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div className="text-xs font-semibold text-foreground">{t('Show embeds and link previews')}</div>
          <Switch
            checked={showEmbedsPreviews}
            onCheckedChange={(val) => {
              setShowEmbedsPreviews(val);
              persistAppearance({ showEmbedsPreviews: val });
            }}
          />
        </div>
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div className="text-xs font-semibold text-foreground">{t('Show emoji reactions')}</div>
          <Switch
            checked={showEmojiReactions}
            onCheckedChange={(val) => {
              setShowEmojiReactions(val);
              persistAppearance({ showEmojiReactions: val });
            }}
          />
        </div>
      </div>

      {/* Show spoiler content select */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2 border-b border-border/50">
        <div className="flex-1">
          <div className="text-xs font-semibold text-foreground">{t('Show spoiler content')}</div>
          <div className="text-2xs text-muted-foreground">{t('Pilih kapan konten spoiler disembunyikan')}</div>
        </div>
        <div className="w-full sm:w-56 shrink-0">
          <FormDropdown
            size="sm"
            value={spoilerDisplay}
            onChange={(val) => {
              setSpoilerDisplay(val as any);
              persistAppearance({ spoilerDisplay: val as any });
            }}
            options={[
              { value: 'click', label: t('On click') },
              { value: 'mod', label: t('On colonies I moderate') },
              { value: 'always', label: t('Always') },
            ]}
          />
        </div>
      </div>

      {/* Split view & user avatars */}
      <div className="space-y-2">
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div className="text-xs font-semibold text-foreground">{t('Open threads in split view')}</div>
          <Switch
            checked={openThreadsSplitView}
            onCheckedChange={(val) => {
              setOpenThreadsSplitView(val);
              persistAppearance({ openThreadsSplitView: val });
            }}
          />
        </div>
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-semibold text-foreground">{t('Show user avatars')}</div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('To hide avatars, go to Accessibility and select Compact under Chat Message Display.')}
            </div>
          </div>
          <Switch
            checked={showUserAvatars}
            onCheckedChange={(val) => {
              setShowUserAvatars(val);
              persistAppearance({ showUserAvatars: val });
            }}
          />
        </div>
        <div className="flex items-center justify-between py-2 border-b border-border/50">
          <div>
            <div className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <span>{t('Show Favorites colony')}</span>
              <span className="text-3xs font-black label-caps bg-primary text-primary-foreground px-1.5 py-0.5 rounded-full shadow-xs">
                {t('BETA')}
              </span>
            </div>
            <div className="text-2xs text-muted-foreground mt-0.5">
              {t('Your Favorites stay saved, even if you toggle this off. Learn more.')}
            </div>
          </div>
          <Switch
            checked={showFavoritesServer}
            onCheckedChange={(val) => {
              setShowFavoritesServer(val);
              persistAppearance({ showFavoritesServer: val });
            }}
          />
        </div>
      </div>

      {/* Related Settings card */}
      <AppearanceChatBackgroundSection />

      <div className="space-y-2 pt-1">
        <div className="text-2xs font-bold label-caps text-muted-foreground">
          {t('Related Settings')}
        </div>
        <div
          onClick={() => {
            onNavigateSection?.('accessibility');
            setTimeout(() => {
              document.getElementById('accessibility-visual-density')?.scrollIntoView({ behavior: 'smooth' });
            }, 80);
          }}
          className="flex items-center justify-between p-3.5 rounded-xl border border-border/70 bg-card hover:bg-muted/40 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
              <SlidersHorizontal className="size-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors">
                {t('Accessibility')}
              </div>
              <div className="text-2xs text-muted-foreground">
                {t('Adjust the visual density of chat messages and UI')}
              </div>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground group-hover:text-foreground transition-colors" />
        </div>
      </div>
    </div>
  );
}
