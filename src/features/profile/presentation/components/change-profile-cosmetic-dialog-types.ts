export interface ChangeProfileCosmeticDialogProps {
  mode: 'effect' | 'frame';
  open: boolean;
  onClose: () => void;
  currentValue?: string;
  onApply: (id: string) => void;
  userName: string;
  userId?: string;
  displayNameStyle?: string;
  username?: string | null;
  avatarUrl?: string | null;
  avatarDecoration?: string;
  nameplate?: string;
  bannerColor?: string;
  bannerUrl?: string | null;
  themePrimary?: string;
  themeAccent?: string;
  profileEffect?: string;
  profileFrame?: string;
  onOpenShop?: (category?: string) => void;
}
