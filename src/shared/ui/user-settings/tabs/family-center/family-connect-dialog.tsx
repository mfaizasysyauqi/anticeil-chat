import type { FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { MediumDialog } from '@/shared/ui/medium-dialog';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';

interface FamilyConnectDialogProps {
  showConnectModal: boolean;
  setShowConnectModal: (open: boolean) => void;
  handleConnectSubmit: (e: FormEvent) => void;
  isConnecting: boolean;
  connectRole: 'teen' | 'guardian';
  setConnectRole: (role: 'teen' | 'guardian') => void;
  connectInput: string;
  setConnectInput: (val: string) => void;
}

export function FamilyConnectDialog({
  showConnectModal,
  setShowConnectModal,
  handleConnectSubmit,
  isConnecting,
  connectRole,
  setConnectRole,
  connectInput,
  setConnectInput,
}: FamilyConnectDialogProps) {
  const { t } = useTranslation();
  return (
      <MediumDialog
        open={showConnectModal}
        onOpenChange={setShowConnectModal}
        icon={<UserPlus className="w-4 h-4 text-primary shrink-0" />}
        title={t('Hubungkan Akun Keluarga')}
        description={t('Masukkan @username, email, atau kode pairing (ATC-...) akun yang ingin dihubungkan.')}
        onSubmit={handleConnectSubmit}
        isLoading={isConnecting}
        confirmLabel={t('Kirim Permintaan')}
      >
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-muted/50 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => setConnectRole('teen')}
              className={cn(
                'py-1.5 rounded-md transition-colors cursor-pointer text-center',
                connectRole === 'teen'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('Undang Remaja (Saya Wali)')}
            </button>
            <button
              type="button"
              onClick={() => setConnectRole('guardian')}
              className={cn(
                'py-1.5 rounded-md transition-colors cursor-pointer text-center',
                connectRole === 'guardian'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {t('Hubungkan Wali (Saya Remaja)')}
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">
              {connectRole === 'teen' ? t('Username / Kode Pairing Remaja') : t('Username / Kode Pairing Orang Tua')}
            </label>
            <Input
              value={connectInput}
              onChange={(e) => setConnectInput(e.target.value)}
              placeholder={t('@username atau ATC-XXXXXX')}
              className="h-9 text-xs bg-muted/40 border-border"
              autoFocus
              required
            />
          </div>
        </div>
      </MediumDialog>
  );
}
