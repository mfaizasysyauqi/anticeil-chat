import { AppsActivityPopover, type AppsActivityPopoverProps } from '@/features/apps/presentation/components/apps-activity-popover';

export type ChatAppsPopoverProps = AppsActivityPopoverProps;

export function ChatAppsPopover(props: ChatAppsPopoverProps) {
  return <AppsActivityPopover {...props} />;
}
