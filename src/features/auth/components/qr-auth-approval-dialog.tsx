import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/core/i18n';
import { Laptop, ShieldCheck, XCircle, CheckCircle2 } from 'lucide-react';
import { AnticeilLogo } from '@/components/ui/anticeil-logo';
import { getSocket } from '@/providers/socket-provider';
import { api } from '@/lib/api';
import { toast } from 'sonner';

export function QrAuthApprovalDialog() {
  const { t } = useTranslation();
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [currentUser, setCurrentUser] = useState<any>(null);

  useEffect(() => {
    // Check if URL has qr_ticket param
    const checkParams = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const ticket = params.get('qr_ticket');
        if (ticket) {
          setTicketId(ticket);
          // Check if current user is logged in
          const storedUser = localStorage.getItem('anticeil_current_user');
          if (storedUser) {
            try {
              setCurrentUser(JSON.parse(storedUser));
            } catch {}
          }
          setIsOpen(true);
        }
      } catch {}
    };

    checkParams();
  }, []);

  const clearQueryParam = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('qr_ticket');
      window.history.replaceState({}, '', url.pathname + (url.search || ''));
    } catch {}
  };

  const handleDeny = () => {
    setIsOpen(false);
    clearQueryParam();
    toast.info(t('Permintaan login desktop dibatalkan.'));
  };

  const handleApprove = async () => {
    if (!ticketId) return;
    const storedToken = localStorage.getItem('token') || localStorage.getItem('ap_token');
    if (!storedToken) {
      toast.error(t('Anda harus login di perangkat ini terlebih dahulu sebelum menyetujui login QR.'));
      return;
    }

    setIsApproving(true);
    try {
      const res = await api.request<{
        success: boolean;
        ticketId: string;
        token: string;
        user: any;
      }>('POST', '/v1/authn/qr/authorize', { ticketId });

      try {
        const channel = new BroadcastChannel('anticeil_qr_auth');
        channel.postMessage({ ticketId, token: res.token, user: res.user });
        channel.close();
      } catch {}

      try {
        const socket = getSocket();
        if (socket && socket.connected) {
          socket.emit('qr:authorize', { ticketId, token: res.token, user: res.user });
          socket.emit(`qr:authorized:${ticketId}`, { ticketId, token: res.token, user: res.user });
        }
      } catch {}

      setIsOpen(false);
      clearQueryParam();
      toast.success(t('Login desktop berhasil diotorisasi! 🎉'));
    } catch (err: any) {
      toast.error(err?.message || t('Gagal mengotorisasi login QR.'));
    } finally {
      setIsApproving(false);
    }
  };

  if (!isOpen || !ticketId) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleDeny()}>
      <DialogContent size="sm" className="text-center select-none">
        <DialogHeader className="space-y-1 flex flex-col items-center text-center">
          <div className="size-12 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center mb-1 text-primary shadow-xs">
            <Laptop className="size-6" />
          </div>
          <DialogTitle className="text-base font-bold text-foreground">
            {t('Otorisasi Login Desktop')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground max-w-xs leading-relaxed">
            {t('Perangkat desktop meminta izin untuk masuk ke akun Anticeil Anda.')}
          </DialogDescription>
        </DialogHeader>

        {/* User Badge Info */}
        {currentUser && (
          <div className="my-3 p-3 rounded-xl bg-muted/50 border border-border/80 flex items-center gap-3 text-left">
            <div className="size-9 rounded-full bg-primary/20 border border-primary/30 overflow-hidden flex items-center justify-center shrink-0">
              {currentUser.avatar || currentUser.imageUrl ? (
                <img
                  src={currentUser.avatar || currentUser.imageUrl}
                  alt={currentUser.name}
                  className="size-full object-cover"
                />
              ) : (
                <span className="text-xs font-bold text-primary">
                  {(currentUser.name || currentUser.email || 'A').slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-foreground truncate">
                {currentUser.name || currentUser.username || 'Pengguna'}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {currentUser.email || 'Akun Anticeil'}
              </div>
            </div>
            <ShieldCheck className="size-4 text-success-text shrink-0" />
          </div>
        )}

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            disabled={isApproving}
            onClick={handleDeny}
            className="h-9 text-xs font-semibold border-border hover:bg-muted cursor-pointer"
          >
            {t('Tolak')}
          </Button>
          <Button
            type="button"
            variant="default"
            disabled={isApproving}
            onClick={handleApprove}
            className="h-9 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs"
          >
            {isApproving ? t('Mengotorisasi...') : t('Izinkan Masuk')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
