import React from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';
import { securityApi } from '@/features/user-settings/data/datasources/security-api';
import { profileApi } from '@/features/profile/data/datasources/profile-api';

export interface AccountContactRowsProps {
  currentUser: any;
  isEmailRevealed: boolean;
  setIsEmailRevealed: (v: boolean) => void;
  isPhoneRevealed: boolean;
  setIsPhoneRevealed: (v: boolean) => void;
  isEditingEmail: boolean;
  setIsEditingEmail: (v: boolean) => void;
  editEmailInput: string;
  setEditEmailInput: (v: string) => void;
  emailPasswordInput: string;
  setEmailPasswordInput: (v: string) => void;
  isSavingEmail: boolean;
  setIsSavingEmail: (v: boolean) => void;
  isEditingPhone: boolean;
  setIsEditingPhone: (v: boolean) => void;
  editPhoneInput: string;
  setEditPhoneInput: (v: string) => void;
  isSavingPhone: boolean;
  setIsSavingPhone: (v: boolean) => void;
  maskedEmail: string;
  maskedPhone: string;
}

export function AccountContactRows({
  currentUser,
  isEmailRevealed,
  setIsEmailRevealed,
  isPhoneRevealed,
  setIsPhoneRevealed,
  isEditingEmail,
  setIsEditingEmail,
  editEmailInput,
  setEditEmailInput,
  emailPasswordInput,
  setEmailPasswordInput,
  isSavingEmail,
  setIsSavingEmail,
  isEditingPhone,
  setIsEditingPhone,
  editPhoneInput,
  setEditPhoneInput,
  isSavingPhone,
  setIsSavingPhone,
  maskedEmail,
  maskedPhone,
}: AccountContactRowsProps) {
  const { t } = useTranslation();

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = editEmailInput.trim();
    if (!clean || clean === currentUser?.email) {
      setIsEditingEmail(false);
      return;
    }
    setIsSavingEmail(true);
    try {
      const res = await securityApi.updateEmail({
        email: clean,
        password: emailPasswordInput || undefined,
      });
      if (currentUser) {
        currentUser.email = res.email || clean;
      }
      toast.success(t('Email akun berhasil diperbarui!'));
      setIsEditingEmail(false);
      setEmailPasswordInput('');
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui email'));
    } finally {
      setIsSavingEmail(false);
    }
  };

  const handleSavePhone = async () => {
    setIsSavingPhone(true);
    try {
      const clean = editPhoneInput.trim();
      await profileApi.updateProfile({ phoneNumber: clean });
      toast.success(
        clean ? t('Nomor telepon berhasil diperbarui!') : t('Nomor telepon berhasil dihapus!'),
      );
      setIsEditingPhone(false);
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memperbarui nomor telepon'));
    } finally {
      setIsSavingPhone(false);
    }
  };

  return (
    <>
      {/* Email row */}
      <div className="p-4 flex items-center justify-between gap-4">
        <div>
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Email')}
          </div>
          <div className="text-xs font-mono text-foreground mt-0.5 flex items-center gap-2">
            <span>{isEmailRevealed ? currentUser?.email || t('Belum ditambahkan') : maskedEmail}</span>
            {currentUser?.email && (
              <button
                type="button"
                onClick={() => setIsEmailRevealed(!isEmailRevealed)}
                className="text-primary hover:underline text-2xs font-semibold cursor-pointer"
              >
                {isEmailRevealed ? t('Hide') : t('Reveal')}
              </button>
            )}
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => {
            setIsEditingEmail(!isEditingEmail);
            setEditEmailInput(currentUser?.email || '');
            setEmailPasswordInput('');
          }}
          className="h-8 text-xs font-semibold px-3.5 cursor-pointer"
        >
          {isEditingEmail ? t('Batal') : t('Edit')}
        </Button>
      </div>

      {isEditingEmail && (
        <form onSubmit={handleEmailSubmit} className="p-4 bg-muted/20 space-y-3">
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('Email Baru')}
            </label>
            <Input
              type="email"
              value={editEmailInput}
              onChange={(e) => setEditEmailInput(e.target.value)}
              placeholder={t('nama@email.com')}
              className="text-xs h-9 bg-input border-border text-foreground"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-muted-foreground uppercase tracking-wider">
              {t('Password Akun (Konfirmasi)')}
            </label>
            <Input
              type="password"
              value={emailPasswordInput}
              onChange={(e) => setEmailPasswordInput(e.target.value)}
              placeholder={t('Masukkan password akun Anda')}
              className="text-xs h-9 bg-input border-border text-foreground"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              disabled={isSavingEmail}
              onClick={() => setIsEditingEmail(false)}
              className="h-8 text-xs font-semibold"
            >
              {t('Batal')}
            </Button>
            <Button
              type="submit"
              size="sm"
              disabled={
                isSavingEmail ||
                !editEmailInput.trim() ||
                editEmailInput.trim() === currentUser?.email
              }
              className="h-8 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
            >
              {isSavingEmail ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  {t('Menyimpan...')}
                </>
              ) : (
                t('Simpan Email')
              )}
            </Button>
          </div>
        </form>
      )}

      {/* Phone Number row */}
      <div className="p-4 flex items-center justify-between gap-4">
        <div>
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Phone Number')}
          </div>
          <div className="text-xs font-mono text-foreground mt-0.5 flex items-center gap-2">
            <span>
              {editPhoneInput
                ? isPhoneRevealed
                  ? editPhoneInput
                  : maskedPhone
                : t('Belum ditambahkan')}
            </span>
            {editPhoneInput && (
              <button
                type="button"
                onClick={() => setIsPhoneRevealed(!isPhoneRevealed)}
                className="text-primary hover:underline text-2xs font-semibold cursor-pointer"
              >
                {isPhoneRevealed ? t('Hide') : t('Reveal')}
              </button>
            )}
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setIsEditingPhone(!isEditingPhone)}
          className="h-8 text-xs font-semibold px-3.5 cursor-pointer"
        >
          {isEditingPhone ? t('Batal') : editPhoneInput ? t('Edit') : t('Tambah')}
        </Button>
      </div>

      {isEditingPhone && (
        <div className="p-4 bg-muted/20 space-y-2">
          <Input
            value={editPhoneInput}
            onChange={(e) => setEditPhoneInput(e.target.value)}
            placeholder="+62 812-xxxx-xxxx"
            className="text-xs h-9 bg-input border-border text-foreground font-mono"
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              disabled={isSavingPhone}
              onClick={handleSavePhone}
              className="h-8 text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer"
            >
              {isSavingPhone ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                  {t('Menyimpan...')}
                </>
              ) : (
                t('Simpan Nomor')
              )}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
