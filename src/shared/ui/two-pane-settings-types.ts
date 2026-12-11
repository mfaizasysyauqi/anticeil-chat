export interface SettingsNavItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
  isDanger?: boolean;
  onClick?: () => void;
  /** Sub-items shown as indented scroll-spy nav (Discord "Data & Privacy" style) */
  subItems?: { id: string; label: string }[];
}
export interface SettingsNavGroup {
  key?: string;
  title?: string;
  items: SettingsNavItem[];
}
