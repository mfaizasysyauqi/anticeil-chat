import { X, Bookmark, Link as LinkIcon, Shield } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { FormDropdown } from '@/shared/ui/form-dropdown';
import { useTranslation } from '@/core/i18n/index';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type { UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';

type WidgetCreatorKind = 'note' | 'interests' | 'links' | 'colony' | null;

interface ProfileBoardWidgetCreatorsProps {
  profileWidgets: UserProfileWidgets;
  activeWidgetCreator: WidgetCreatorKind;
  setActiveWidgetCreator: (value: WidgetCreatorKind) => void;
  isEditingNote: boolean;
  setIsEditingNote: (value: boolean) => void;
  noteEmojiInput: string;
  setNoteEmojiInput: (value: string) => void;
  noteTitleInput: string;
  setNoteTitleInput: (value: string) => void;
  noteContentInput: string;
  setNoteContentInput: (value: string) => void;
  handleSaveCustomNote: (e: React.FormEvent) => void;
  newLinkLabelInput: string;
  setNewLinkLabelInput: (value: string) => void;
  newLinkUrlInput: string;
  setNewLinkUrlInput: (value: string) => void;
  handleAddSocialLink: (e: React.FormEvent) => void;
  userColoniesList: Colony[];
  handleSelectFeaturedColony: (colony: Colony) => void;
}

export function ProfileBoardWidgetCreators({
  profileWidgets,
  activeWidgetCreator,
  setActiveWidgetCreator,
  isEditingNote,
  setIsEditingNote,
  noteEmojiInput,
  setNoteEmojiInput,
  noteTitleInput,
  setNoteTitleInput,
  noteContentInput,
  setNoteContentInput,
  handleSaveCustomNote,
  newLinkLabelInput,
  setNewLinkLabelInput,
  newLinkUrlInput,
  setNewLinkUrlInput,
  handleAddSocialLink,
  userColoniesList,
  handleSelectFeaturedColony,
}: ProfileBoardWidgetCreatorsProps) {
  const { t } = useTranslation();
  return (
    <>
      {(activeWidgetCreator === 'note' || isEditingNote) && (
        <form
          onSubmit={handleSaveCustomNote}
          className="p-4 rounded-xl border border-sidebar-primary/40 bg-card space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <Bookmark className="w-3.5 h-3.5 text-sidebar-primary" />
              {t('Atur Widget Catatan')}
            </span>
            <X
              className="w-4 h-4 cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={() => {
                setActiveWidgetCreator(null);
                setIsEditingNote(false);
              }}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="w-16">
                <label className="text-xss text-muted-foreground block mb-1">
                  {t('Emoji')}
                </label>
                <Input
                  type="text"
                  value={noteEmojiInput}
                  onChange={(e) => setNoteEmojiInput(e.target.value)}
                  className="text-center text-sm h-8"
                />
              </div>
              <div className="flex-1">
                <label className="text-xss text-muted-foreground block mb-1">
                  {t('Judul Catatan')}
                </label>
                <Input
                  type="text"
                  value={noteTitleInput}
                  onChange={(e) => setNoteTitleInput(e.target.value)}
                  placeholder={t('e.g. Focus Goal / About Me')}
                  className="text-xs h-8"
                />
              </div>
            </div>
            <div>
              <label className="text-xss text-muted-foreground block mb-1">
                {t('Isi Catatan')}
              </label>
              <Input
                type="text"
                value={noteContentInput}
                onChange={(e) => setNoteContentInput(e.target.value)}
                placeholder={t(
                  'Tulis catatan singkat atau status yang ingin Anda tampilkan...'
                )}
                className="text-xs h-8"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="tealSecondary"
              onClick={() => {
                setActiveWidgetCreator(null);
                setIsEditingNote(false);
              }}
              className="h-7 text-xs"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="teal"
              className="h-7 text-xs font-bold"
            >
              {t('Simpan Catatan')}
            </Button>
          </div>
        </form>
      )}

      {/* Inline Creator: Social Link */}
      {activeWidgetCreator === 'links' && !profileWidgets.socialLinks && (
        <form
          onSubmit={handleAddSocialLink}
          className="p-4 rounded-xl border border-sidebar-primary/40 bg-card space-y-3 shadow-xs"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-sidebar-primary" />
              {t('Tambah Tautan Baru')}
            </span>
            <X
              className="w-4 h-4 cursor-pointer text-muted-foreground hover:text-foreground"
              onClick={() => setActiveWidgetCreator(null)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="text-xss text-muted-foreground block mb-1">
                {t('Nama Label')}
              </label>
              <Input
                type="text"
                value={newLinkLabelInput}
                onChange={(e) => setNewLinkLabelInput(e.target.value)}
                placeholder={t('mis. GitHub / Portofolio')}
                className="text-xs h-8"
              />
            </div>
            <div>
              <label className="text-xss text-muted-foreground block mb-1">
                {t('URL Tautan')}
              </label>
              <Input
                type="text"
                value={newLinkUrlInput}
                onChange={(e) => setNewLinkUrlInput(e.target.value)}
                placeholder="https://..."
                className="text-xs h-8"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="tealSecondary"
              onClick={() => setActiveWidgetCreator(null)}
              className="h-7 text-xs"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              variant="teal"
              className="h-7 text-xs font-bold"
            >
              {t('Tambah Tautan')}
            </Button>
          </div>
        </form>
      )}

      {/* Inline Creator: Featured Colony */}
      {activeWidgetCreator === 'colony' && !profileWidgets.featuredColony && (() => {
        const selectableColonies = userColoniesList.filter((c) => c.id !== 'anticeil');
        return (
          <div className="p-4 rounded-xl border border-sidebar-primary/40 bg-card space-y-3 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sidebar-primary" />
                {t('Pilih Colony Unggulan')}
              </span>
              <X
                className="w-4 h-4 cursor-pointer text-muted-foreground hover:text-foreground"
                onClick={() => setActiveWidgetCreator(null)}
              />
            </div>
            {selectableColonies.length > 0 ? (
              <FormDropdown
                size="sm"
                placeholder={t('Pilih colony untuk ditampilkan...')}
                options={selectableColonies.map((col) => ({
                  value: col.id,
                  label: col.name,
                }))}
                onValueChange={(colonyId) => {
                  const found = selectableColonies.find((c) => c.id === colonyId);
                  if (found) handleSelectFeaturedColony(found);
                }}
              />
            ) : (
              <p className="text-xs text-muted-foreground">
                {t('Anda belum bergabung dengan colony apapun.')}
              </p>
            )}
          </div>
        );
      })()}
    </>
  );
}
