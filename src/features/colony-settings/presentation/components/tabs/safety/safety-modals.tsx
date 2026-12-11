import { RaidProtectionModal } from '@/features/colony-settings/presentation/components/tabs/safety/raid-protection-modal';
import { DmSpamProtectionModal } from '@/features/colony-settings/presentation/components/tabs/safety/dm-spam-protection-modal';
import { AutoModModal } from '@/features/colony-settings/presentation/components/tabs/safety/automod-modal';
import { PermissionsModal } from '@/features/colony-settings/presentation/components/tabs/safety/permissions-modal';
import type { SafetyModalsProps } from '@/features/colony-settings/presentation/components/tabs/safety/safety-modal-types';

export function SafetyModals(props: SafetyModalsProps) {
  return (
    <>
      <RaidProtectionModal {...props} />
      <DmSpamProtectionModal {...props} />
      <AutoModModal {...props} />
      <PermissionsModal {...props} />
    </>
  );
}
