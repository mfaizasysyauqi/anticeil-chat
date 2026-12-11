import { RaidProtectionModal } from './raid-protection-modal';
import { DmSpamProtectionModal } from './dm-spam-protection-modal';
import { AutoModModal } from './automod-modal';
import { PermissionsModal } from './permissions-modal';
import type { SafetyModalsProps } from './safety-modal-types';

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
