import { useRef, useState } from 'react';
import { CheckCircle2, FileText, Loader2, Upload } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Badge } from '@/shared/ui/badge';
import { Input } from '@/shared/ui/input';
import { cn } from '@/shared/utils';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { copilotApi, type ParsedCvSummary } from '@/features/copilot/data/datasources/copilot-api';

interface AtlasCopilotCvSectionProps {
  cvProfile: ParsedCvSummary | null;
  targetRole: string;
  onTargetRoleChange: (role: string) => void;
  onCvUpdated: (cv: ParsedCvSummary | null) => void;
}

export function AtlasCopilotCvSection({
  cvProfile,
  targetRole,
  onTargetRoleChange,
  onCvUpdated,
}: AtlasCopilotCvSectionProps) {
  const { t } = useTranslation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isParsingCv, setIsParsingCv] = useState(false);
  const [showPasteCv, setShowPasteCv] = useState(false);
  const [rawCvText, setRawCvText] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const handleCvFile = async (file: File) => {
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      toast.error(t('Ukuran file CV maksimal 6 MB.'));
      return;
    }
    setIsParsingCv(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      const parsed = await copilotApi.parseCv({
        fileName: file.name,
        mimeType: file.type,
        fileBase64: base64,
        roleHint: targetRole,
      });
      onCvUpdated(parsed);
      toast.success(t('CV berhasil diringkas untuk konteks Copilot!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengekstrak CV.'));
    } finally {
      setIsParsingCv(false);
    }
  };

  const handleParseRawCv = async () => {
    if (!rawCvText.trim() || rawCvText.trim().length < 20) {
      toast.error(t('Tempel minimal 20 karakter teks CV Anda.'));
      return;
    }
    setIsParsingCv(true);
    try {
      const parsed = await copilotApi.parseCv({
        rawText: rawCvText.trim(),
        roleHint: targetRole,
      });
      onCvUpdated(parsed);
      setShowPasteCv(false);
      setRawCvText('');
      toast.success(t('Ringkasan CV diperbarui!'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal memproses teks CV.'));
    } finally {
      setIsParsingCv(false);
    }
  };

  return (
    <div className="rounded-xl border border-border bg-muted/20 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
          {t('3. Konteks CV & Posisi Target (Opsional untuk Live Dub)')}
        </div>
        <button
          type="button"
          onClick={() => setShowPasteCv((v) => !v)}
          className="text-2xs font-semibold text-accent-cyan-text hover:underline cursor-pointer"
        >
          {showPasteCv ? t('Tutup input teks') : t('Tempel teks CV')}
        </button>
      </div>

      <Input
        value={targetRole}
        onChange={(e) => onTargetRoleChange(e.target.value)}
        placeholder={t('Posisi dilamar, mis. Senior Backend Engineer (Node/Postgres)...')}
        className="h-8 text-xs bg-background/70 border-border"
      />

      {showPasteCv ? (
        <div className="space-y-2">
          <textarea
            value={rawCvText}
            onChange={(e) => setRawCvText(e.target.value)}
            rows={3}
            placeholder={t('Tempel ringkasan pengalaman, proyek, dan angka metrik Anda...')}
            className="w-full rounded-lg border border-border bg-background/70 p-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-accent-cyan"
          />
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              size="sm"
              onClick={handleParseRawCv}
              disabled={isParsingCv}
              className="h-7 text-xs bg-accent-cyan text-accent-cyan-foreground hover:bg-accent-cyan/90"
            >
              {isParsingCv ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" /> : null}
              {t('Simpan & Ringkas CV')}
            </Button>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            const f = e.dataTransfer?.files?.[0];
            if (f) void handleCvFile(f);
          }}
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            'rounded-lg border border-dashed p-3 text-center cursor-pointer transition-colors',
            isDragging
              ? 'border-accent-cyan bg-accent-cyan/10'
              : 'border-border hover:border-accent-cyan/50 hover:bg-muted/30'
          )}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleCvFile(f);
              e.currentTarget.value = '';
            }}
          />
          {isParsingCv ? (
            <div className="flex items-center justify-center gap-2 text-xs text-accent-cyan-text py-1">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{t('Mengekstrak & meringkas CV dengan Llama 3.3 70B...')}</span>
            </div>
          ) : cvProfile ? (
            <div className="text-left space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-foreground flex items-center gap-1.5 truncate">
                  <FileText className="w-3.5 h-3.5 text-accent-cyan-text shrink-0" />
                  <span className="truncate">{cvProfile.fileName || cvProfile.headline}</span>
                </span>
                <span className="text-xss text-accent-teal-text font-semibold shrink-0 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  {t('Siap (<400ms)')}
                </span>
              </div>
              <p className="text-2xs text-muted-foreground line-clamp-2">{cvProfile.summaryText}</p>
              {cvProfile.skills.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {cvProfile.skills.slice(0, 6).map((s) => (
                    <Badge key={s} variant="secondary" className="text-xss px-1.5 py-0">
                      {s}
                    </Badge>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1 py-1 text-muted-foreground">
              <Upload className="w-4 h-4 text-accent-cyan-text" />
              <span className="text-xs font-medium text-foreground">
                {t('Drop CV PDF / DOCX / TXT di sini atau klik untuk pilih')}
              </span>
              <span className="text-xss">
                {t('Diekstrak menjadi ringkasan JSON ringkas agar respons copilot super cepat')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
