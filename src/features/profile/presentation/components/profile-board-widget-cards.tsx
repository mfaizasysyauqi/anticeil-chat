import { Tag, Link as LinkIcon, Globe, ExternalLink, Pencil, Trash2, X, Sparkles } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Badge } from '@/shared/ui/badge';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { useTranslation } from '@/core/i18n/index';
import { sanitizeHref } from '@/shared/utils/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';

type WidgetCreatorKind = 'note' | 'interests' | 'links' | 'colony' | null;

interface ProfileBoardWidgetCardsProps {
  profileWidgets: UserProfileWidgets;
  setActiveWidgetCreator: (value: WidgetCreatorKind) => void;
  setNoteTitleInput: (value: string) => void;
  setNoteContentInput: (value: string) => void;
  setNoteEmojiInput: (value: string) => void;
  setIsEditingNote: (value: boolean) => void;
  handleDeleteCustomNote: () => void;
  handleDeleteInterestsWidget: () => void;
  newTagInput: string;
  setNewTagInput: (value: string) => void;
  handleAddInterestTag: (e: React.FormEvent) => void;
  handleRemoveInterestTag: (tag: string) => void;
  handleDeleteSocialLinksWidget: () => void;
  newLinkLabelInput: string;
  setNewLinkLabelInput: (value: string) => void;
  newLinkUrlInput: string;
  setNewLinkUrlInput: (value: string) => void;
  handleAddSocialLink: (e: React.FormEvent) => void;
  handleRemoveSocialLink: (linkId: string) => void;
  userColoniesList: Colony[];
  handleSelectFeaturedColony: (colony: Colony) => void;
  handleDeleteFeaturedColony: () => void;
}

export function ProfileBoardWidgetCards({
  profileWidgets,
  setActiveWidgetCreator,
  setNoteTitleInput,
  setNoteContentInput,
  setNoteEmojiInput,
  setIsEditingNote,
  handleDeleteCustomNote,
  handleDeleteInterestsWidget,
  newTagInput,
  setNewTagInput,
  handleAddInterestTag,
  handleRemoveInterestTag,
  handleDeleteSocialLinksWidget,
  newLinkLabelInput,
  setNewLinkLabelInput,
  newLinkUrlInput,
  setNewLinkUrlInput,
  handleAddSocialLink,
  handleRemoveSocialLink,
  userColoniesList,
  handleSelectFeaturedColony,
  handleDeleteFeaturedColony,
}: ProfileBoardWidgetCardsProps) {
  const { t } = useTranslation();
  return (
    <>
      {/* WIDGET 1: Custom Note Card (Active) */}
      {profileWidgets.customNote && (
        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs relative group">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="size-9 rounded-xl bg-sidebar-primary/10 border border-sidebar-primary/30 flex items-center justify-center text-lg shrink-0">
                {profileWidgets.customNote.emoji || '📌'}
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-foreground">
                  {profileWidgets.customNote.title}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {profileWidgets.customNote.content}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <Button
                size="sm"
                variant="tealGhost"
                onClick={() => {
                  setNoteTitleInput(profileWidgets.customNote?.title || '');
                  setNoteContentInput(profileWidgets.customNote?.content || '');
                  setNoteEmojiInput(profileWidgets.customNote?.emoji || '📌');
                  setIsEditingNote(true);
                }}
                className="h-7 px-2 text-xs cursor-pointer"
                title={t('Edit Catatan')}
              >
                <Pencil className="w-3.5 h-3.5" />
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={handleDeleteCustomNote}
                className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 cursor-pointer"
                title={t('Hapus Widget')}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* WIDGET 2: Interests / Minat & Keahlian Chips */}
      {profileWidgets.interests && (
        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Tag className="w-3.5 h-3.5 text-sidebar-primary" />
              <span className="text-xs font-bold text-foreground">
                {profileWidgets.interests.title || t('Minat & Keahlian')}
              </span>
              <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
                {profileWidgets.interests.tags.length}
              </Badge>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDeleteInterestsWidget}
              className="h-6 px-1.5 text-destructive hover:bg-destructive/10"
              title={t('Hapus Widget')}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {profileWidgets.interests.tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-secondary text-foreground text-xs font-medium border border-border/70 group"
              >
                <span>{tag}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveInterestTag(tag)}
                  className="text-muted-foreground hover:text-destructive transition-colors"
                  title={t('Hapus tag')}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>

          <form
            onSubmit={handleAddInterestTag}
            className="flex items-center gap-2 pt-1"
          >
            <Input
              type="text"
              value={newTagInput}
              onChange={(e) => setNewTagInput(e.target.value)}
              placeholder={t('Tambah keahlian (e.g. React, UI/UX, Anticeil)...')}
              className="flex-1 text-xs h-8"
            />
            <Button
              type="submit"
              size="sm"
              variant="teal"
              className="h-8 text-xs font-semibold"
            >
              + {t('Tambah')}
            </Button>
          </form>
        </div>
      )}

      {/* WIDGET 3: Social & Web Links */}
      {profileWidgets.socialLinks && (
        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <LinkIcon className="w-3.5 h-3.5 text-sidebar-primary" />
              <span className="text-xs font-bold text-foreground">
                {profileWidgets.socialLinks.title || t('Tautan & Jejaring')}
              </span>
              <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4">
                {profileWidgets.socialLinks.links.length}
              </Badge>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDeleteSocialLinksWidget}
              className="h-6 px-1.5 text-destructive hover:bg-destructive/10"
              title={t('Hapus Widget')}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>

          <div className="space-y-1.5">
            {profileWidgets.socialLinks.links.map((link) => (
              <div
                key={link.id}
                className="flex items-center justify-between p-2 rounded-lg bg-secondary/40 border border-border/60 hover:border-sidebar-primary/40 transition-colors"
              >
                <a
                  href={sanitizeHref(link.url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-xs font-semibold text-foreground hover:text-sidebar-primary truncate"
                >
                  <Globe className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="truncate">{link.label}</span>
                  <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => handleRemoveSocialLink(link.id)}
                  className="text-muted-foreground hover:text-destructive p-1 rounded"
                  title={t('Hapus tautan')}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleAddSocialLink}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 border-t border-border/40"
          >
            <Input
              type="text"
              value={newLinkLabelInput}
              onChange={(e) => setNewLinkLabelInput(e.target.value)}
              placeholder={t('Label (e.g. GitHub)')}
              className="text-xs h-8"
            />
            <div className="flex items-center gap-2">
              <Input
                type="text"
                value={newLinkUrlInput}
                onChange={(e) => setNewLinkUrlInput(e.target.value)}
                placeholder="https://..."
                className="flex-1 text-xs h-8"
              />
              <Button
                type="submit"
                size="sm"
                variant="teal"
                className="h-8 text-xs font-semibold"
              >
                + {t('Tambah')}
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* WIDGET 4: Featured Colony Card */}
      {profileWidgets.featuredColony && (
        <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CommunityAvatar
                name={profileWidgets.featuredColony.colonyName}
                imageUrl={profileWidgets.featuredColony.icon}
                size={32}
                variant="squircle"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="text-xss text-muted-foreground uppercase font-semibold">
                  {t('Colony Unggulan')}
                </div>
                {userColoniesList.filter((c) => c.id !== 'anticeil').length > 0 ? (
                  <FormDropdown
                    size="xs"
                    value={profileWidgets.featuredColony.colonyId}
                    options={userColoniesList
                      .filter((c) => c.id !== 'anticeil')
                      .map((col) => ({ value: col.id, label: col.name }))}
                    onValueChange={(colonyId) => {
                      const found = userColoniesList.find((c) => c.id === colonyId);
                      if (found) handleSelectFeaturedColony(found);
                    }}
                    triggerClassName="max-w-[200px]"
                  />
                ) : (
                  <div className="text-xs font-bold text-foreground">
                    {profileWidgets.featuredColony.colonyName}
                  </div>
                )}
              </div>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleDeleteFeaturedColony}
              className="h-6 px-1.5 text-destructive hover:bg-destructive/10"
              title={t('Hapus Widget')}
            >
              <Trash2 className="w-3 h-3" />
            </Button>
          </div>
        </div>
      )}

      {/* Empty State when no widgets on board */}
      {!profileWidgets.customNote &&
        !profileWidgets.interests &&
        !profileWidgets.socialLinks &&
        !profileWidgets.featuredColony && (
          <div className="p-8 rounded-2xl border border-dashed border-border/80 text-center space-y-3 bg-muted/10">
            <div className="size-12 rounded-2xl bg-secondary/80 flex items-center justify-center text-xl mx-auto text-sidebar-primary">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <div className="text-xs font-bold text-foreground">
                {t('Belum ada widget di Board')}
              </div>
              <p className="text-2xs text-muted-foreground max-w-sm mx-auto leading-relaxed">
                {t(
                  'Tambahkan catatan kustom, daftar minat & keahlian, atau tautan profil Anda untuk mempercantik kartu profil Anticeil.'
                )}
              </p>
            </div>
            <Button
              size="sm"
              variant="teal"
              onClick={() => setActiveWidgetCreator('note')}
              className="text-xs font-bold h-8 px-4"
            >
              + {t('Tambah Widget Pertama')}
            </Button>
          </div>
        )}
    </>
  );
}
