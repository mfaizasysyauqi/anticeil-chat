import { User } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/shared/ui/dialog';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import type { CommunityCustomRole, ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface AddPermissionTargetDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  colonyRoles: CommunityCustomRole[];
  members: ColonyMember[];
  onAddOverwrite: (targetId: string, type: 'role' | 'member', name: string) => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AddPermissionTargetDialog({
  isOpen,
  onOpenChange,
  colonyRoles,
  members,
  onAddOverwrite,
  t,
}: AddPermissionTargetDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent size="md" className="bg-background border border-border text-foreground">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground">
            {t('Tambahkan Peran atau Anggota')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Pilih peran atau anggota untuk membuat hak akses khusus di channel ini.')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          <div className="space-y-2">
            <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
              {t('Peran Colony')}
            </span>
            <div className="max-h-40 overflow-y-auto space-y-1 custom-scrollbar">
              {colonyRoles.map((role) => (
                <button
                  key={role.id}
                  type="button"
                  onClick={() => onAddOverwrite(role.id, 'role', role.name)}
                  className="w-full flex items-center justify-between p-2 rounded-lg border border-transparent hover:border-border text-xs font-semibold cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="size-3 rounded-full shrink-0"
                      style={{ backgroundColor: role.color || 'hsl(var(--primary))' }}
                    />
                    <span>{role.name}</span>
                  </div>
                  <span className="text-xss text-muted-foreground font-mono">
                    {t('{{count}} izin', { count: role.permissions?.length || 0 })}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {members.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-border/60">
              <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
                {t('Anggota')}
              </span>
              <div className="max-h-40 overflow-y-auto space-y-1 custom-scrollbar">
                {members.map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onAddOverwrite(member.id, 'member', member.name)}
                    className="w-full flex items-center justify-between p-2 rounded-lg border border-transparent hover:border-border text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      <DisplayNameText name={member.name} userId={member.id} />
                    </div>
                    <span className="text-xss text-muted-foreground font-mono">
                      {member.role || t('Member')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
