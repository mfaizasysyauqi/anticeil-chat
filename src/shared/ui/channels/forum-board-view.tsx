import {
  MessagesSquare,
  Search,
  TrendingUp,
  ChevronDown,
  Plus,
  X,
} from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils/index';
import { CHANNEL_HORIZONTAL_PADDING } from '@/core/constants/layout';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '@/shared/ui/dropdown-menu';
import { CommunityAvatar } from '@/shared/ui/chat-avatar';
import { DisplayNameText } from '@/shared/ui/display-name-text';
import dayjs from 'dayjs';
import { useTranslation } from '@/core/i18n/index';
import { useChatBackground } from '@/shared/hooks/use-chat-background';
import { chatBackgroundStyle } from '@/shared/utils/chat-background';
import type { ForumChannelViewProps } from '@/shared/ui/channels/forum-channel-view-types';

export function ForumBoardView({
  activeChannel,
  setActiveThread,
  channelThreadsList,
  forumSearchQuery,
  setForumSearchQuery,
  forumSort,
  setForumSort,
  isForumComposerOpen,
  setIsForumComposerOpen,
  forumNewTitle,
  setForumNewTitle,
  forumNewMessage,
  setForumNewMessage,
  isSubmittingForumPost,
  onCreateForumPost,
  channelPaddingClass = 'px-4 lg:px-6',
  t,
}: ForumChannelViewProps) {
  const { t: tx, locale } = useTranslation();
  const chatBackground = useChatBackground();
  const filteredForumPosts = (() => {
    let list = [...channelThreadsList];
    if (forumSearchQuery.trim()) {
      const q = forumSearchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.creatorName.toLowerCase().includes(q),
      );
    }
    if (forumSort === 'active') {
      list.sort(
        (a, b) =>
          new Date(b.lastMessageAt || b.createdAt || (b as any).created || '').getTime() -
          new Date(a.lastMessageAt || a.createdAt || (a as any).created || '').getTime(),
      );
    } else {
      list.sort(
        (a, b) =>
          new Date(b.createdAt || (b as any).created || '').getTime() -
          new Date(a.createdAt || (a as any).created || '').getTime(),
      );
    }
    return list;
  })();

  // 2. Forum Board List View
  return (
    <div
      style={chatBackgroundStyle(chatBackground)}
      className="flex-1 min-h-0 flex flex-col w-full h-full bg-background text-foreground"
    >
      {/* Top Search & Actions Bar */}
      <div className={cn('flex h-12 items-center justify-between gap-2 border-b border-sidebar-border bg-background shrink-0', channelPaddingClass)}>
        {/* Search or create a post input */}
        <div className="relative flex-1 min-w-0 max-w-md">
          <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
          <Input
            value={forumSearchQuery}
            onChange={(e) => setForumSearchQuery(e.target.value)}
            placeholder={t('Search or create a post...')}
            className="h-8 pl-9 text-xs bg-muted border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary"
          />
        </div>

        {/* Right actions: Sort & View, + New Post */}
        <div className="flex items-center gap-2 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs gap-1.5 bg-muted border-border text-foreground hover:bg-accent cursor-pointer"
              >
                <TrendingUp className="size-3.5 text-muted-foreground" />
                <span className="hidden sm:inline">
                  {forumSort === 'newest' ? t('Sort & View') : t('Aktivitas Terakhir')}
                </span>
                <ChevronDown className="size-3 text-muted-foreground hidden sm:block" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="text-xs bg-background border-border text-foreground">
              <DropdownMenuItem
                onClick={() => setForumSort('newest')}
                className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
              >
                {t('Terbaru (Waktu Dibuat)')}
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => setForumSort('active')}
                className="cursor-pointer hover:bg-primary hover:text-primary-foreground"
              >
                {t('Aktivitas Terakhir (Balasan Baru)')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            onClick={() => setIsForumComposerOpen((prev) => !prev)}
            className="h-8 px-3 bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold gap-1.5 shadow-md cursor-pointer"
          >
            <Plus className="size-4" />
            <span className="hidden sm:inline">{t('New Post')}</span>
          </Button>
        </div>
      </div>

      {/* Inline Post Composer (when user clicks New Post) */}
      {isForumComposerOpen && (
        <div className={`${channelPaddingClass} py-3 border-b border-border bg-card/80 animate-in fade-in-50 duration-150`}>
          <form
            onSubmit={onCreateForumPost}
            className="space-y-3 w-full p-4 rounded-xl border border-border bg-muted/60 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold label-caps text-foreground flex items-center gap-1.5">
                <MessagesSquare className="size-3.5 text-primary" />
                <span>{t('Create a Post in')} #{activeChannel?.name}</span>
              </h4>
              <button
                type="button"
                onClick={() => setIsForumComposerOpen(false)}
                className="text-muted-foreground hover:text-foreground p-1 rounded"
              >
                <X className="size-3.5" />
              </button>
            </div>

            <div>
              <label className="text-2xs font-bold label-caps text-muted-foreground block mb-1">
                {t('Title')}
              </label>
              <Input
                value={forumNewTitle}
                onChange={(e) => setForumNewTitle(e.target.value)}
                placeholder={t('Post title...')}
                className="text-sm font-semibold h-10 bg-background border-border text-foreground placeholder:text-muted-foreground focus-visible:ring-1 focus-visible:ring-primary"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="text-2xs font-bold label-caps text-muted-foreground block mb-1">
                {t('Message')}
              </label>
              <textarea
                value={forumNewMessage}
                onChange={(e) => setForumNewMessage(e.target.value)}
                placeholder={t('Tulis pesan atau topik diskusi di sini...')}
                rows={4}
                className="w-full text-xs rounded-md bg-background border border-border p-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setIsForumComposerOpen(false)}
                className="text-xs text-muted-foreground hover:text-foreground hover:bg-accent"
              >
                {t('Cancel')}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={isSubmittingForumPost || !forumNewTitle.trim()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold h-8 px-5"
              >
                {isSubmittingForumPost ? t('Posting...') : t('Post')}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Posts List Cards */}
      <div
        className={cn(
          'flex-1 min-h-0 overflow-y-auto py-4 custom-scrollbar',
          channelPaddingClass === CHANNEL_HORIZONTAL_PADDING
            ? 'pl-3.5 sm:pl-4 md:pl-5 lg:pl-6 pr-3.5 sm:pr-4 md:pr-5 lg:pr-[18px]'
            : channelPaddingClass
        )}
      >
        {filteredForumPosts.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="size-16 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary mb-4">
              <MessagesSquare className="size-8" />
            </div>
            <h3 className="text-base font-bold text-foreground mb-1">
              {forumSearchQuery
                ? t('No posts matching query')
                : tx('There are no posts in #{{name}}', { name: activeChannel?.name || '' })}
            </h3>
            <p className="text-xs text-muted-foreground max-w-sm mb-5 leading-relaxed">
              {forumSearchQuery
                ? t('Coba gunakan kata kunci pencarian yang lain.')
                : t('Be the first to start an organized discussion in this forum channel!')}
            </p>
            {!isForumComposerOpen && (
              <Button
                onClick={() => setIsForumComposerOpen(true)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold gap-1.5 shadow-md cursor-pointer"
              >
                <Plus className="size-4" />
                <span>{t('Create a Post')}</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2.5 w-full">
            {filteredForumPosts.map((post) => (
              <div
                key={post.id}
                onClick={() => setActiveThread(post)}
                className="p-4 rounded-xl bg-card/60 hover:bg-card border border-border hover:border-primary/50 transition-all cursor-pointer group flex flex-col justify-between shadow-xs hover:shadow-md gap-3"
              >
                <div className="flex items-start gap-3">
                  <CommunityAvatar
                    name={post.creatorName}
                    imageUrl={post.creatorAvatar}
                    size={36}
                    className="shrink-0 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors mb-1 truncate">
                      {post.name}
                    </h4>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      <DisplayNameText name={post.creatorName} userId={post.creatorId} className="font-semibold text-foreground/90" />:{' '}
                      {post.name}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 text-2xs text-muted-foreground pt-2 border-t border-border/50">
                  <div className="flex items-center gap-1.5 text-foreground font-medium">
                    <MessagesSquare className="size-3.5 text-primary" />
                    <span>{post.messageCount || 0}</span>
                  </div>
                  <span>•</span>
                  <span className="font-mono">
                    {dayjs(post.lastMessageAt || post.createdAt || (post as any).created)
                      .locale(locale === 'en' ? 'en' : 'id')
                      .fromNow()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
