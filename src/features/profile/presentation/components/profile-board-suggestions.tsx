import { X, Tag, Bookmark, Link as LinkIcon, Shield, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from '@/core/i18n/index';
import type { UserProfileWidgets } from '@/features/profile/data/datasources/profile-api';

type WidgetCreatorKind = 'note' | 'interests' | 'links' | 'colony' | null;

interface ProfileBoardSuggestionsProps {
  profileWidgets: UserProfileWidgets;
  persistWidgets: (newWidgets: UserProfileWidgets) => void;
  setActiveWidgetCreator: (value: WidgetCreatorKind) => void;
  setIsEditingNote: (value: boolean) => void;
}

export function ProfileBoardSuggestions({
  profileWidgets,
  persistWidgets,
  setActiveWidgetCreator,
  setIsEditingNote,
}: ProfileBoardSuggestionsProps) {
  const { t } = useTranslation();
  return (
    <>
      {!profileWidgets.dismissedSuggested && (
        <div className="p-3.5 rounded-xl border border-border/80 bg-card space-y-3 relative shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-foreground">
              {t('Suggested for you')}
            </span>
            <button
              type="button"
              onClick={() =>
                persistWidgets({ ...profileWidgets, dismissedSuggested: true })
              }
              className="text-muted-foreground hover:text-foreground p-1 rounded cursor-pointer transition-colors"
              title={t('Tutup')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Suggestion 1: Minat & Keahlian */}
            <div
              onClick={() => {
                if (!profileWidgets.interests) {
                  persistWidgets({
                    ...profileWidgets,
                    interests: {
                      title: t('Minat & Keahlian'),
                      tags: ['UI/UX Design', 'Fullstack Dev'],
                    },
                  });
                  toast.success(t('Widget Minat & Keahlian ditambahkan!'));
                } else {
                  toast.info(t('Widget Minat & Keahlian sudah aktif'));
                }
              }}
              className="h-20 rounded-xl border border-border/70 bg-secondary/30 hover:bg-secondary/60 p-3 flex flex-col justify-between hover:border-sidebar-primary/60 cursor-pointer group shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="size-6 rounded-lg bg-sidebar-primary/10 text-sidebar-primary flex items-center justify-center text-xs group-hover:scale-105 transition-transform">
                  <Tag className="w-3.5 h-3.5" />
                </div>
                <Plus className="w-3.5 h-3.5 text-muted-foreground group-hover:text-sidebar-primary" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                {t('Minat & Keahlian')}
              </span>
            </div>

            {/* Suggestion 2: Catatan Profil */}
            <div
              onClick={() => {
                if (!profileWidgets.customNote) {
                  setActiveWidgetCreator('note');
                  setIsEditingNote(true);
                } else {
                  setIsEditingNote(true);
                }
              }}
              className="h-20 rounded-xl border border-border/70 bg-secondary/30 hover:bg-secondary/60 p-3 flex flex-col justify-between hover:border-sidebar-primary/60 cursor-pointer group shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="size-6 rounded-lg bg-sidebar-primary/10 text-sidebar-primary flex items-center justify-center text-xs group-hover:scale-105 transition-transform">
                  <Bookmark className="w-3.5 h-3.5" />
                </div>
                <Plus className="w-3.5 h-3.5 text-muted-foreground group-hover:text-sidebar-primary" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                {t('Catatan / Highlight')}
              </span>
            </div>

            {/* Suggestion 3: Tautan Sosial */}
            <div
              onClick={() => {
                if (!profileWidgets.socialLinks) {
                  setActiveWidgetCreator('links');
                } else {
                  toast.info(t('Widget Tautan sudah aktif'));
                }
              }}
              className="h-20 rounded-xl border border-border/70 bg-secondary/30 hover:bg-secondary/60 p-3 flex flex-col justify-between hover:border-sidebar-primary/60 cursor-pointer group shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="size-6 rounded-lg bg-sidebar-primary/10 text-sidebar-primary flex items-center justify-center text-xs group-hover:scale-105 transition-transform">
                  <LinkIcon className="w-3.5 h-3.5" />
                </div>
                <Plus className="w-3.5 h-3.5 text-muted-foreground group-hover:text-sidebar-primary" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                {t('Tautan & Jejaring')}
              </span>
            </div>

            {/* Suggestion 4: Colony Unggulan */}
            <div
              onClick={() => setActiveWidgetCreator('colony')}
              className="h-20 rounded-xl border border-border/70 bg-secondary/30 hover:bg-secondary/60 p-3 flex flex-col justify-between hover:border-sidebar-primary/60 cursor-pointer group shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="size-6 rounded-lg bg-sidebar-primary/10 text-sidebar-primary flex items-center justify-center text-xs group-hover:scale-105 transition-transform">
                  <Shield className="w-3.5 h-3.5" />
                </div>
                <Plus className="w-3.5 h-3.5 text-muted-foreground group-hover:text-sidebar-primary" />
              </div>
              <span className="text-xs font-semibold text-foreground">
                {t('Colony Unggulan')}
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
