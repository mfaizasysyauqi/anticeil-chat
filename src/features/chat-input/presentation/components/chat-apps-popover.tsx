import { AppsActivityPopover, type AppsActivityPopoverProps } from '@/shared/ui/apps-activity-popover';

export type ChatAppsPopoverProps = AppsActivityPopoverProps;

export function ChatAppsPopover(props: ChatAppsPopoverProps) {
  return <AppsActivityPopover {...props} />;
}
