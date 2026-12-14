import { AppsAntAppPopover, type AppsAntAppPopoverProps } from '@/shared/ui/apps-antapp-popover';

export type ChatAppsPopoverProps = AppsAntAppPopoverProps;

export function ChatAppsPopover(props: ChatAppsPopoverProps) {
  return <AppsAntAppPopover {...props} />;
}
