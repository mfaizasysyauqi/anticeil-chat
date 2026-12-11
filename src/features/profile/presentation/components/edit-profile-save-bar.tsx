import { FloatingSaveBar } from '@/shared/ui/floating-save-bar';
import { useTranslation } from '@/core/i18n/index';
import type { EditProfileLoaderModel } from '@/features/profile/presentation/components/use-edit-profile-loader';
import type { EditProfileActionsModel } from '@/features/profile/presentation/components/use-edit-profile-actions';

interface EditProfileSaveBarProps {
  profile: EditProfileLoaderModel;
  actions: EditProfileActionsModel;
  onOpenChange: (open: boolean) => void;
}

export function EditProfileSaveBar({ profile, actions, onOpenChange }: EditProfileSaveBarProps) {
  const { t } = useTranslation();
  const {
    pendingBannerFile,
    pendingAvatarFile,
    savedSnapshot,
    buildProfileSnapshot,
    profileBannerColor,
    profileBannerUrl,
    profileAvatarUrl,
    profileAvatarDecoration,
    profileStatusThought,
    profileBioText,
    profilePronouns,
    profileNameplate,
    profileFrame,
    profileEffect,
    profileTheme,
    displayNameStyle,
  } = profile;
  const { isSaving, handleSaveProfile } = actions;
  return (
    <>
        {(Boolean(pendingBannerFile || pendingAvatarFile) ||
          (savedSnapshot !== null &&
            buildProfileSnapshot({
              bannerColor: profileBannerColor,
              bannerUrl: profileBannerUrl,
              avatarUrl: profileAvatarUrl,
              avatarDecoration: profileAvatarDecoration,
              statusThought: profileStatusThought,
              bio: profileBioText,
              pronouns: profilePronouns,
              nameplate: profileNameplate,
              profileFrame: profileFrame,
              profileEffect: profileEffect,
              theme: profileTheme,
              displayNameStyle: displayNameStyle,
            }) !== savedSnapshot)) && (
          <FloatingSaveBar
            disablePortal
            message={t('Perubahan akan langsung disimpan ke profil publik Anda.')}
            shortMessage={t('Simpan perubahan profil?')}
            onReset={() => onOpenChange(false)}
            resetLabel={t('Batal')}
            onSave={handleSaveProfile}
            isSaving={isSaving}
            saveVariant="teal"
          />
        )}
    </>
  );
}
