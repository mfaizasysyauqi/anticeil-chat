import { AppsActivityPopover, type AppsActivityPopoverProps } from '@/features/apps/components/apps-activity-popover';

export type ChatAppsPopoverProps = AppsActivityPopoverProps;

export function ChatAppsPopover(props: ChatAppsPopoverProps) {
  return <AppsActivityPopover {...props} />;
}
