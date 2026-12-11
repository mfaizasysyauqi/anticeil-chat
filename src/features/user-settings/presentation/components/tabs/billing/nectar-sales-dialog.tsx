import { useState } from 'react';
import { Building2, Copy } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { api } from '@/core/network/api';
import { useTranslation } from '@/core/i18n/index';
import { toast } from 'sonner';

interface NectarSalesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NectarSalesDialog({ open, onOpenChange }: NectarSalesDialogProps) {
  const { t } = useTranslation();
  const [salesCompany, setSalesCompany] = useState('');
  const [salesEmail, setSalesEmail] = useState('');
  const [salesTeamSize, setSalesTeamSize] = useState(() => t('50-250 anggota'));
  const [salesNotes, setSalesNotes] = useState('');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader className="text-left space-y-1">
          <DialogTitle className="text-base font-bold flex items-center gap-2 text-tier-royal-text">
            <Building2 className="w-5 h-5" />
            <span>{t('Royal Enterprise Custom Contract')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Untuk PO/Invoice perusahaan, MSA/SLA khusus, atau volume deployment lebih dari 1 Colony.')}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 pt-1">
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground">{t('Nama Perusahaan / Organisasi')}</label>
            <Input
              value={salesCompany}
              onChange={(e) => setSalesCompany(e.target.value)}
              placeholder={t('PT Contoh Teknologi Nusantara')}
              className="h-9 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="space-y-1">
              <label className="text-2xs font-semibold text-foreground">{t('Email Kantor')}</label>
              <Input
                type="email"
                value={salesEmail}
                onChange={(e) => setSalesEmail(e.target.value)}
                placeholder={t('it@perusahaan.co.id')}
                className="h-9 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-2xs font-semibold text-foreground">{t('Estimasi Ukuran Tim')}</label>
              <Input
                value={salesTeamSize}
                onChange={(e) => setSalesTeamSize(e.target.value)}
                placeholder={t('50-250 anggota')}
                className="h-9 text-xs"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-2xs font-semibold text-foreground">{t('Kebutuhan Khusus (Opsional)')}</label>
            <Input
              value={salesNotes}
              onChange={(e) => setSalesNotes(e.target.value)}
              placeholder={t('SAML SSO, invoice PPN/Faktur Pajak, dedicated onboarding...')}
              className="h-9 text-xs"
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const summary = t(
                  'Anticeil Royal Enterprise Inquiry\nPerusahaan: {{company}}\nEmail: {{email}}\nUkuran Tim: {{teamSize}}\nCatatan: {{notes}}',
                  {
                    company: salesCompany || '-',
                    email: salesEmail || '-',
                    teamSize: salesTeamSize || '-',
                    notes: salesNotes || '-',
                  },
                );
                navigator.clipboard.writeText(summary);
                toast.success(t('Ringkasan kebutuhan & alamat enterprise@anticeil.com disalin ke clipboard!'));
              }}
              className="h-8 text-xs gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{t('Salin Ringkasan')}</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={async () => {
                if (!salesCompany.trim() || !salesEmail.includes('@')) {
                  toast.error(t('Isi nama perusahaan dan email kantor yang valid.'));
                  return;
                }
                try {
                  const res = await api.post<{ ticketId?: string; id?: string }>('/v1/billing/enterprise-inquiry', {
                    companyName: salesCompany.trim(),
                    email: salesEmail.trim(),
                    teamSize: salesTeamSize,
                    notes: salesNotes.trim(),
                  });
                  const ticketLabel = res?.ticketId || res?.id || '';
                  onOpenChange(false);
                  setSalesCompany('');
                  setSalesEmail('');
                  setSalesNotes('');
                  toast.success(
                    ticketLabel
                      ? t('Permintaan Royal Enterprise tercatat ({{code}}). Tim kami akan menghubungi Anda.', { code: ticketLabel })
                      : t('Permintaan Royal Enterprise berhasil dikirim ke tim sales.'),
                  );
                } catch (err: any) {
                  toast.error(err?.message || t('Gagal mengirim permintaan enterprise.'));
                }
              }}
              className="h-8 text-xs font-bold bg-tier-royal hover:bg-tier-royal/90 text-tier-royal-foreground cursor-pointer"
            >
              {t('Kirim ke Enterprise Sales')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
