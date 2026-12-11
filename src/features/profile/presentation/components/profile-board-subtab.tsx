import React, { useState } from 'react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import type { Colony } from '@/features/chat/domain/entities/chat-types';
import type {
  UserProfileWidgets,
  SocialLinkItem,
} from '@/features/profile/data/datasources/profile-api';
import { ProfileBoardSuggestions } from '@/features/profile/presentation/components/profile-board-suggestions';
import { ProfileBoardWidgetCreators } from '@/features/profile/presentation/components/profile-board-widget-creators';
import { ProfileBoardWidgetCards } from '@/features/profile/presentation/components/profile-board-widget-cards';

export interface ProfileBoardSubtabProps {
  profileWidgets: UserProfileWidgets;
  persistWidgets: (newWidgets: UserProfileWidgets) => void;
  userColoniesList: Colony[];
}

export function ProfileBoardSubtab({
  profileWidgets,
  persistWidgets,
  userColoniesList,
}: ProfileBoardSubtabProps) {
  const { t } = useTranslation();

  // Active Widget Creator: 'note' | 'interests' | 'links' | 'colony' | null
  const [activeWidgetCreator, setActiveWidgetCreator] = useState<
    'note' | 'interests' | 'links' | 'colony' | null
  >(null);

  // Widget Inputs
  const [noteTitleInput, setNoteTitleInput] = useState('');
  const [noteContentInput, setNoteContentInput] = useState('');
  const [noteEmojiInput, setNoteEmojiInput] = useState('📌');
  const [isEditingNote, setIsEditingNote] = useState(false);

  const [newTagInput, setNewTagInput] = useState('');
  const [newLinkLabelInput, setNewLinkLabelInput] = useState('');
  const [newLinkUrlInput, setNewLinkUrlInput] = useState('');

  // Custom Note Widget Handlers
  const handleSaveCustomNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitleInput.trim() && !noteContentInput.trim()) {
      toast.error(t('Judul atau isi catatan diperlukan'));
      return;
    }
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      customNote: {
        title: noteTitleInput.trim() || t('Catatan Profil'),
        content: noteContentInput.trim() || t('Sedang fokus mengerjakan projek.'),
        emoji: noteEmojiInput || '📌',
      },
    };
    persistWidgets(updated);
    setIsEditingNote(false);
    setActiveWidgetCreator(null);
    toast.success(t('Widget Catatan berhasil disimpan! 🎉'));
  };

  const handleDeleteCustomNote = () => {
    const updated: UserProfileWidgets = { ...profileWidgets, customNote: null };
    persistWidgets(updated);
    toast.info(t('Widget Catatan dihapus'));
  };

  // Interests / Minat Widget Handlers
  const handleAddInterestTag = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagInput.trim()) return;
    const tag = newTagInput.trim();
    const currentTags = profileWidgets.interests?.tags || [];
    if (currentTags.includes(tag)) {
      toast.info(t('Tag sudah ada di daftar!'));
      return;
    }
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      interests: {
        title: profileWidgets.interests?.title || t('Minat & Keahlian'),
        tags: [...currentTags, tag],
      },
    };
    setNewTagInput('');
    persistWidgets(updated);
    toast.success(t('Tag berhasil ditambahkan!'));
  };

  const handleRemoveInterestTag = (tag: string) => {
    const currentTags = profileWidgets.interests?.tags || [];
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      interests: {
        title: profileWidgets.interests?.title || t('Minat & Keahlian'),
        tags: currentTags.filter((t) => t !== tag),
      },
    };
    persistWidgets(updated);
  };

  const handleDeleteInterestsWidget = () => {
    const updated: UserProfileWidgets = { ...profileWidgets, interests: null };
    persistWidgets(updated);
    toast.info(t('Widget Minat & Keahlian dihapus'));
  };

  // Social Links Widget Handlers
  const handleAddSocialLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLinkLabelInput.trim() || !newLinkUrlInput.trim()) {
      toast.error(t('Label dan alamat tautan diperlukan'));
      return;
    }
    let cleanUrl = newLinkUrlInput.trim();
    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      cleanUrl = `https://${cleanUrl}`;
    }
    const newLink: SocialLinkItem = {
      id: `link_${Date.now()}`,
      label: newLinkLabelInput.trim(),
      url: cleanUrl,
    };
    const currentLinks = profileWidgets.socialLinks?.links || [];
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      socialLinks: {
        title: profileWidgets.socialLinks?.title || t('Tautan & Jejaring'),
        links: [...currentLinks, newLink],
      },
    };
    setNewLinkLabelInput('');
    setNewLinkUrlInput('');
    persistWidgets(updated);
    setActiveWidgetCreator(null);
    toast.success(t('Tautan berhasil ditambahkan! 🔗'));
  };

  const handleRemoveSocialLink = (linkId: string) => {
    const currentLinks = profileWidgets.socialLinks?.links || [];
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      socialLinks: {
        title: profileWidgets.socialLinks?.title || t('Tautan & Jejaring'),
        links: currentLinks.filter((l) => l.id !== linkId),
      },
    };
    persistWidgets(updated);
  };

  const handleDeleteSocialLinksWidget = () => {
    const updated: UserProfileWidgets = { ...profileWidgets, socialLinks: null };
    persistWidgets(updated);
    toast.info(t('Widget Tautan dihapus'));
  };

  // Featured Colony Widget Handlers
  const handleSelectFeaturedColony = (colony: Colony) => {
    const updated: UserProfileWidgets = {
      ...profileWidgets,
      featuredColony: {
        colonyId: colony.id,
        colonyName: colony.name,
        icon: colony.iconUrl || undefined,
        role: 'Anggota',
      },
    };
    persistWidgets(updated);
    setActiveWidgetCreator(null);
    toast.success(t('Komunitas "{{colony}}" dijadikan unggulan! 🏰', { colony: colony.name }));
  };

  const handleDeleteFeaturedColony = () => {
    const updated: UserProfileWidgets = { ...profileWidgets, featuredColony: null };
    persistWidgets(updated);
    toast.info(t('Widget Colony Unggulan dihapus'));
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-foreground">{t('Your Widgets')}</span>
          <Badge variant="secondary" className="text-xss px-1.5 py-0 h-4 font-semibold">
            {[
              profileWidgets.customNote ? 1 : 0,
              profileWidgets.interests ? 1 : 0,
              profileWidgets.socialLinks ? 1 : 0,
              profileWidgets.featuredColony ? 1 : 0,
            ].reduce((a, b) => a + b, 0)}{' '}
            {t('Aktif')}
          </Badge>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="teal"
            onClick={() => {
              if (!profileWidgets.customNote) {
                setActiveWidgetCreator('note');
              } else if (!profileWidgets.interests) {
                setActiveWidgetCreator('interests');
              } else if (!profileWidgets.socialLinks) {
                setActiveWidgetCreator('links');
              } else if (!profileWidgets.featuredColony) {
                setActiveWidgetCreator('colony');
              } else {
                setActiveWidgetCreator('note');
              }
            }}
            className="text-xs px-3 h-8 font-semibold cursor-pointer"
          >
            + {t('Add Widget')}
          </Button>
        </div>
      </div>

      {/* Suggested for you (Clean Anticeil Widgets) */}

      <ProfileBoardSuggestions
        profileWidgets={profileWidgets}
        persistWidgets={persistWidgets}
        setActiveWidgetCreator={setActiveWidgetCreator}
        setIsEditingNote={setIsEditingNote}
      />

      <ProfileBoardWidgetCreators
        profileWidgets={profileWidgets}
        activeWidgetCreator={activeWidgetCreator}
        setActiveWidgetCreator={setActiveWidgetCreator}
        isEditingNote={isEditingNote}
        setIsEditingNote={setIsEditingNote}
        noteEmojiInput={noteEmojiInput}
        setNoteEmojiInput={setNoteEmojiInput}
        noteTitleInput={noteTitleInput}
        setNoteTitleInput={setNoteTitleInput}
        noteContentInput={noteContentInput}
        setNoteContentInput={setNoteContentInput}
        handleSaveCustomNote={handleSaveCustomNote}
        newLinkLabelInput={newLinkLabelInput}
        setNewLinkLabelInput={setNewLinkLabelInput}
        newLinkUrlInput={newLinkUrlInput}
        setNewLinkUrlInput={setNewLinkUrlInput}
        handleAddSocialLink={handleAddSocialLink}
        userColoniesList={userColoniesList}
        handleSelectFeaturedColony={handleSelectFeaturedColony}
      />

      <ProfileBoardWidgetCards
        profileWidgets={profileWidgets}
        setActiveWidgetCreator={setActiveWidgetCreator}
        setNoteTitleInput={setNoteTitleInput}
        setNoteContentInput={setNoteContentInput}
        setNoteEmojiInput={setNoteEmojiInput}
        setIsEditingNote={setIsEditingNote}
        handleDeleteCustomNote={handleDeleteCustomNote}
        handleDeleteInterestsWidget={handleDeleteInterestsWidget}
        newTagInput={newTagInput}
        setNewTagInput={setNewTagInput}
        handleAddInterestTag={handleAddInterestTag}
        handleRemoveInterestTag={handleRemoveInterestTag}
        handleDeleteSocialLinksWidget={handleDeleteSocialLinksWidget}
        newLinkLabelInput={newLinkLabelInput}
        setNewLinkLabelInput={setNewLinkLabelInput}
        newLinkUrlInput={newLinkUrlInput}
        setNewLinkUrlInput={setNewLinkUrlInput}
        handleAddSocialLink={handleAddSocialLink}
        handleRemoveSocialLink={handleRemoveSocialLink}
        userColoniesList={userColoniesList}
        handleSelectFeaturedColony={handleSelectFeaturedColony}
        handleDeleteFeaturedColony={handleDeleteFeaturedColony}
      />
    </div>
  );
}
