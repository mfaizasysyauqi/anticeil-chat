export interface ActivityColonyItem {
  id: string;
  name: string;
  members: number;
  avatarFallback: string;
  iconUrl?: string;
  color?: string;
  isPrimary?: boolean;
}

export type ActivityServerItem = ActivityColonyItem;
