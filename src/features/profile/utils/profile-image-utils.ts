import { toast } from 'sonner';
import { translate as t } from '@/core/i18n';
import { uploadMediaToR2 } from '@/shared/utils/upload';

export function compressAndLoadImage(
  file: File,
  maxWidth: number,
  maxHeight: number,
  onSuccess: (dataUrl: string) => void,
): void {
  if (!file.type.startsWith('image/')) {
    toast.error(t('Silakan pilih file gambar (PNG, JPG, WebP)'));
    return;
  }
  const reader = new FileReader();
  reader.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/webp', 0.85);
        onSuccess(dataUrl);
      } else {
        onSuccess(e.target?.result as string);
      }

      uploadMediaToR2(file).then((remote) => {
        if (remote.isRemote && remote.url) {
          onSuccess(remote.url);
        }
      });
    };
    img.src = e.target?.result as string;
  };
  reader.readAsDataURL(file);
}
