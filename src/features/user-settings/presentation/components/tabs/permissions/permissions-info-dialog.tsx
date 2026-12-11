import type { Dispatch, SetStateAction } from 'react';
import { ShieldAlert } from 'lucide-react';
import { SmallDialog } from '@/shared/ui/small-dialog';
import { useTranslation } from '@/core/i18n/index';

interface PermissionsInfoDialogProps {
  infoModalType: 'content-filter' | 'message-requests' | null;
  setInfoModalType: Dispatch<SetStateAction<'content-filter' | 'message-requests' | null>>;
}

export function PermissionsInfoDialog({ infoModalType, setInfoModalType }: PermissionsInfoDialogProps) {
  const { t } = useTranslation();
  return (
      <SmallDialog
        open={infoModalType !== null}
        onOpenChange={(open) => !open && setInfoModalType(null)}
        variant="default"
        icon={<ShieldAlert className="w-4 h-4 text-primary shrink-0" />}
        title={
          infoModalType === 'content-filter'
            ? t('Tentang Filter Konten Sensitif Anticeil')
            : t('Tentang Permintaan Pesan & Perlindungan DM')
        }
        description={
          infoModalType === 'content-filter'
            ? t('Filter Konten Sensitif secara aktif menilai gambar & video yang terdeteksi mengandung konten dewasa eksplisit atau grafis di setiap percakapan.')
            : t('Permintaan Pesan menahan DM pertama dari pengguna non-teman sebelum masuk ke daftar obrolan utama Anda.')
        }
        hideCancel
        confirmLabel={t('Mengerti')}
        onConfirm={() => setInfoModalType(null)}
      >
        {infoModalType === 'content-filter' ? (
          <ul className="space-y-1.5 text-2xs text-muted-foreground list-disc pl-4">
            <li>{t('Tampilkan: Media langsung terlihat seperti obrolan biasa.')}</li>
            <li>{t('Blur: Media diburamkan dengan tombol konfirmasi klik sebelum terlihat.')}</li>
            <li>{t('Blokir: Media disembunyikan sepenuhnya dan tidak dimuat ke layar Anda.')}</li>
            <li>{t('Jika akun terhubung dengan Family Center, pengaturan minimum dikunci oleh Wali.')}</li>
          </ul>
        ) : (
          <ul className="space-y-1.5 text-2xs text-muted-foreground list-disc pl-4">
            <li>{t('Saat aktif, pesan pertama dari anggota colony bukan teman akan masuk ke tab Permintaan Pesan.')}</li>
            <li>{t('Pesan mencurigakan/spam otomatis disaring ke folder Spam sesuai pengaturan Filter Spam Anda.')}</li>
            <li>{t('Anda juga dapat mengatur izin DM secara terpisah untuk masing-masing colony di pemilih di atas.')}</li>
          </ul>
        )}
      </SmallDialog>
  );
}
