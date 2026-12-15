import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import { NameplateRenderer } from '@/shared/ui/nameplate-renderer';
import {
  getNameplateTextClassName,
  useNameplateTextTone,
} from '@/shared/ui/nameplate-text-tone';
import { resolveCosmeticMediaUrl } from '@/shared/contracts/profile/profile-constants';
import { NAMEPLATE_LAYOUT } from '@/shared/contracts/profile/profile-layout';
import { cn } from '@/shared/utils/index';

const GHOST_ROW_BAR_WIDTHS = ['w-24', 'w-16', 'w-20', 'w-28'] as const;

export interface NameplateChatPreviewProps {
  displayName: string;
  userId?: string | null;
  displayNameStyle?: string | null;
  avatarUrl?: string | null;
  avatarDecoration?: string | null;
  nameplateId?: string | null;
  nameplateImageUrl?: string | null;
  nameplateWebpUrl?: string | null;
  nameplateStaticUrl?: string | null;
  playTrigger?: number | string | null;
  caption?: string | null;
}

export function NameplateChatPreview({
  displayName,
  userId,
  displayNameStyle,
  avatarUrl,
  avatarDecoration,
  nameplateId,
  nameplateImageUrl,
  nameplateWebpUrl,
  nameplateStaticUrl,
  playTrigger,
  caption,
}: NameplateChatPreviewProps) {
  const hasNameplate = Boolean(nameplateId && nameplateId !== 'none');
  const nameplateMediaUrl = hasNameplate
    ? resolveCosmeticMediaUrl(
        'nameplate',
        nameplateId,
        nameplateImageUrl ? { nameplate: nameplateImageUrl } : null,
      )
    : null;
  const textTone = useNameplateTextTone({
    nameplateId,
    imageUrl: hasNameplate ? nameplateMediaUrl : null,
  });

  const renderGhostRow = (barWidthClass: string) => (
    <div key={barWidthClass} aria-hidden="true" className={NAMEPLATE_LAYOUT.CHAT_ROW_CLASS}>
      <span
        className={cn(
          NAMEPLATE_LAYOUT.SIZES.preview.avatarBoxClass,
          'shrink-0 rounded-full bg-foreground/10',
        )}
      />
      <span className={cn('h-4 rounded-md bg-foreground/10', barWidthClass)} />
    </div>
  );

  return (
    <div className="w-full select-none">
      <div className="space-y-1 rounded-xl border border-sidebar-border bg-sidebar p-2">
        {GHOST_ROW_BAR_WIDTHS.slice(0, 2).map(renderGhostRow)}

        <div
          className={cn(
            'relative mx-auto overflow-hidden rounded-lg',
            NAMEPLATE_LAYOUT.CHAT_ROW_CLASS,
          )}
          style={NAMEPLATE_LAYOUT.PREVIEW_WIDTH_STYLE}
        >
          {hasNameplate && (
            <NameplateRenderer
              nameplateId={nameplateId}
              imageUrl={nameplateMediaUrl}
              webpUrl={nameplateWebpUrl}
              staticUrl={nameplateStaticUrl}
              playMode="always-once"
              playTrigger={playTrigger}
            />
          )}
          <CommunityAvatar
            name={displayName}
            imageUrl={avatarUrl}
            avatarDecoration={avatarDecoration}
            avatarDecorationUrl={resolveCosmeticMediaUrl(
              'avatarDecoration',
              avatarDecoration,
              null,
            )}
            size={NAMEPLATE_LAYOUT.SIZES.preview.avatarPx}
            status="online"
            showStatus
            className="relative z-10"
          />
          <DisplayNameText
            name={displayName}
            userId={userId}
            displayNameStyle={displayNameStyle}
            className={cn(
              'relative z-10 min-w-0 truncate',
              NAMEPLATE_LAYOUT.SIZES.preview.nameClass,
              hasNameplate
                ? getNameplateTextClassName(textTone)
                : 'text-sidebar-foreground',
            )}
          />
        </div>

        {GHOST_ROW_BAR_WIDTHS.slice(2).map(renderGhostRow)}
      </div>

      {caption && (
        <p className="mt-3 truncate text-center text-xs font-semibold text-muted-foreground">
          {caption}
        </p>
      )}
    </div>
  );
}
