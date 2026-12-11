import type { ComponentProps } from 'react';
import { useTranslation } from '@/core/i18n/index';
import { ChangeDisplayNameStyleDialog } from '@/features/profile/presentation/components/change-display-name-style-dialog';
import { SelectImageDialog } from '@/features/profile/presentation/components/select-image-dialog';
import { PreviewNectarDialog } from '@/features/profile/presentation/components/preview-nectar-dialog';
import { ProfileThemeColorPicker } from '@/features/profile/presentation/components/profile-theme-color-picker';
import { ChangeAvatarDecorationDialog } from '@/features/profile/presentation/components/change-avatar-decoration-dialog';
import { ChangeNameplateDialog } from '@/features/profile/presentation/components/change-nameplate-dialog';
import { ChangeProfileCosmeticDialog } from '@/features/profile/presentation/components/change-profile-cosmetic-dialog';

export interface ThemeColorPickerOverlayProps {
  open: boolean;
  onClose: () => void;
  target: 'primary' | 'accent';
  primary: string;
  accent: string;
  onChange: (color: string) => void;
}

export interface EditProfileSubDialogsProps {
  nameStyle: ComponentProps<typeof ChangeDisplayNameStyleDialog>;
  selectImage: ComponentProps<typeof SelectImageDialog>;
  previewNectar: ComponentProps<typeof PreviewNectarDialog>;
  themeColorPicker: ThemeColorPickerOverlayProps;
  avatarDecoration: ComponentProps<typeof ChangeAvatarDecorationDialog>;
  nameplate: ComponentProps<typeof ChangeNameplateDialog>;
  profileEffect: ComponentProps<typeof ChangeProfileCosmeticDialog>;
  profileFrame: ComponentProps<typeof ChangeProfileCosmeticDialog>;
}

export function EditProfileSubDialogs({
  nameStyle,
  selectImage,
  previewNectar,
  themeColorPicker,
  avatarDecoration,
  nameplate,
  profileEffect,
  profileFrame,
}: EditProfileSubDialogsProps) {
  const { t } = useTranslation();
  return (
    <>
      <ChangeDisplayNameStyleDialog {...nameStyle} />
      <SelectImageDialog {...selectImage} />
      <PreviewNectarDialog {...previewNectar} />
      {themeColorPicker.open && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-backdrop backdrop-blur-2xs p-4 animate-in fade-in duration-150"
          onClick={themeColorPicker.onClose}
        >
          <div onClick={(e) => e.stopPropagation()}>
            <ProfileThemeColorPicker
              color={themeColorPicker.target === 'primary' ? themeColorPicker.primary : themeColorPicker.accent}
              title={themeColorPicker.target === 'primary' ? t('Warna Utama') : t('Warna Aksen')}
              onChange={themeColorPicker.onChange}
              onClose={themeColorPicker.onClose}
            />
          </div>
        </div>
      )}
      <ChangeAvatarDecorationDialog {...avatarDecoration} />
      <ChangeNameplateDialog {...nameplate} />
      <ChangeProfileCosmeticDialog {...profileEffect} />
      <ChangeProfileCosmeticDialog {...profileFrame} />
    </>
  );
}
