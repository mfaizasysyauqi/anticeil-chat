export * from '@/shared/ui/colonies/mini-rail';
export * from '@/shared/ui/colony-icon';
export * from '@/shared/ui/colonies/create-or-join-colony-dialog';
export * from '@/shared/ui/colonies/edit-colony-dialog';
export * from '@/shared/ui/colonies/delete-colony-dialog';
export * from '@/shared/ui/colonies/leave-colony-dialog';
export * from '@/shared/ui/colonies/colony-invite-dialog';
export * from '@/shared/ui/colonies/invite-preview-dialog';
export * from '@/shared/ui/colonies/colonies-view';
export * from '@/shared/hooks/colonies/use-colony-modals';
export * from '@/shared/api/colonies/colonies-api';

// Backward compatibility aliases during transition
export { MiniRail, MiniRail as ColonyRail, MiniRail as ServerRail } from '@/shared/ui/colonies/mini-rail';
export { ColonyIcon as ServerIcon } from '@/shared/ui/colony-icon';
export { CreateOrJoinColonyDialog as CreateOrJoinServerDialog } from '@/shared/ui/colonies/create-or-join-colony-dialog';
export { EditColonyDialog as EditServerDialog } from '@/shared/ui/colonies/edit-colony-dialog';
export { DeleteColonyDialog as DeleteServerDialog } from '@/shared/ui/colonies/delete-colony-dialog';
export { ColonyInviteDialog as ServerInviteDialog } from '@/shared/ui/colonies/colony-invite-dialog';
export { ColoniesView as ServersView } from '@/shared/ui/colonies/colonies-view';
export { useColonyModals as useServerModals } from '@/shared/hooks/colonies/use-colony-modals';

