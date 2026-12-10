import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  UserPlus,
  Sparkles,
  Search,
  Loader2,
  Check,
  UserCheck,
  AlertCircle,
  QrCode,
  ScanLine,
  Copy,
  Upload,
  CameraOff,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { TopBarIconButton } from '@/components/ui/top-bar-action-button';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/core/i18n';
import { DisplayNameText } from '@/features/profile/components/display-name-text';
import { formatUsername } from '@/lib/utils';
import { resolveCssVarHex } from '@/lib/color-utils';
import { toast } from 'sonner';
import { friendsApi, deduplicateUsers } from '../api/friends-api';
import type { FriendMember, FriendRequest } from '../types';
import type { ColonyMember } from '@/chat/chat-types';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

function extractFriendHandle(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('anticeil:friend:')) {
    return trimmed.slice('anticeil:friend:'.length).trim().replace(/^@/, '');
  }
  const usersMatch = trimmed.match(/\/users\/([^/?#]+)/i);
  if (usersMatch?.[1]) {
    return decodeURIComponent(usersMatch[1]).replace(/^@/, '');
  }
  return trimmed.replace(/^@/, '');
}

export interface AddFriendDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAddFriend: (username: string, userId?: string) => Promise<void> | void;
  isAddingFriend?: boolean;
  currentUser?: any;
  allFriends?: FriendMember[];
  friendRequests?: FriendRequest[];
  members?: ColonyMember[];
}

export function AddFriendDialog({
  open,
  onOpenChange,
  onAddFriend,
  isAddingFriend = false,
  currentUser,
  allFriends = [],
  friendRequests = [],
  members = [],
}: AddFriendDialogProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [searchedQuery, setSearchedQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendMember[]>([]);
  const [sentMap, setSentMap] = useState<Record<string, boolean>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [qrMode, setQrMode] = useState<'none' | 'show' | 'scan'>('none');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrCopied, setQrCopied] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);
  const [manualQrInput, setManualQrInput] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const myHandle =
    currentUser?.username ||
    currentUser?.email?.split('@')[0] ||
    currentUser?.id ||
    'me';
  const myQrPayload = `anticeil:friend:${myHandle}`;

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const performSearch = useCallback(
    async (rawTerm: string) => {
      const clean = extractFriendHandle(rawTerm);
      if (!clean) return;

      setQrMode('none');
      setQuery(clean);
      setSearchedQuery(clean);
      setIsSearching(true);
      setHasSearched(true);

      try {
        const apiResults = await friendsApi.searchUsers(clean);
        const qLower = clean.toLowerCase();
        const friendMatches: FriendMember[] = allFriends.filter(
          (f) =>
            (f.username && f.username.toLowerCase().includes(qLower)) ||
            f.name.toLowerCase().includes(qLower) ||
            (f.email && f.email.toLowerCase().includes(qLower)),
        );
        const localMatches: FriendMember[] = members
          .filter(
            (m) =>
              (m.username && m.username.toLowerCase().includes(qLower)) ||
              m.name.toLowerCase().includes(qLower) ||
              (m.email && m.email.toLowerCase().includes(qLower)),
          )
          .map((m) => ({
            id: m.id,
            name: m.name,
            username: m.username || null,
            avatar: m.avatar || null,
            status: m.status || 'online',
          }));

        setSearchResults(deduplicateUsers([...apiResults, ...friendMatches, ...localMatches]));
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    },
    [allFriends, members],
  );

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    await performSearch(query);
  };

  // Generate QR code when switching to 'show'
  useEffect(() => {
    if (!open) {
      setQrMode('none');
      stopCamera();
      return;
    }
    if (qrMode !== 'show') return;
    let active = true;
    QRCode.toDataURL(myQrPayload, {
      width: 220,
      margin: 2,
      color: { dark: resolveCssVarHex('--qr-fg', '#111827'), light: resolveCssVarHex('--qr-bg', '#ffffff') },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [open, qrMode, myQrPayload, stopCamera]);

  // Start camera & BarcodeDetector loop when switching to 'scan'
  useEffect(() => {
    if (!open || qrMode !== 'scan') {
      stopCamera();
      return;
    }

    let cancelled = false;
    let rafId = 0;
    setScanError(null);

    const startScanner = async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setScanError(t('Kamera tidak tersedia di browser ini. Unggah gambar QR atau tempel kode teman di bawah.'));
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }

        const BarcodeDetectorCtor = (window as any).BarcodeDetector;
        if (!BarcodeDetectorCtor) {
          setScanError(t('Pemindaian kamera otomatis belum didukung browser ini. Unggah gambar QR atau tempel kode teman.'));
          return;
        }
        const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });

        const tick = async () => {
          if (cancelled) return;
          if (videoRef.current && videoRef.current.readyState >= 2) {
            try {
              const codes = await detector.detect(videoRef.current);
              const raw = codes?.[0]?.rawValue;
              if (raw) {
                const handle = extractFriendHandle(raw);
                if (handle) {
                  stopCamera();
                  toast.success(t('QR Code terbaca! Mencari akun...'));
                  void performSearch(handle);
                  return;
                }
              }
            } catch {
              // Ignore single-frame detection errors
            }
          }
          rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
      } catch {
        if (!cancelled) {
          setScanError(t('Izin kamera ditolak atau kamera tidak ditemukan. Unggah gambar QR atau tempel kode teman.'));
        }
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      stopCamera();
    };
  }, [open, qrMode, stopCamera, performSearch, t]);

  const handleScanImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      toast.error(t('Browser belum mendukung baca QR dari gambar. Silakan tempel kode/tautan teman.'));
      return;
    }

    try {
      const bitmap = await createImageBitmap(file);
      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      const codes = await detector.detect(bitmap);
      bitmap.close?.();
      const raw = codes?.[0]?.rawValue;
      if (!raw) {
        toast.error(t('QR Code tidak ditemukan pada gambar tersebut.'));
        return;
      }
      const handle = extractFriendHandle(raw);
      if (handle) {
        toast.success(t('QR Code terbaca! Mencari akun...'));
        await performSearch(handle);
      }
    } catch {
      toast.error(t('Gagal membaca gambar QR Code.'));
    }
  };

  const handleSendRequest = async (user: FriendMember) => {
    setSendingId(user.id);
    try {
      await onAddFriend(user.username || user.name, user.id);
      setSentMap((prev) => ({ ...prev, [user.id]: true }));
    } finally {
      setSendingId(null);
    }
  };

  const isUserFriend = (u: FriendMember) => {
    return allFriends.some(
      (f) => f.id === u.id || (u.username && f.username?.toLowerCase() === u.username.toLowerCase()),
    );
  };

  const isUserPending = (u: FriendMember) => {
    return (
      sentMap[u.id] ||
      friendRequests.some(
        (r) =>
          r.direction === 'outgoing' &&
          (r.id === u.id || (u.username && r.username?.toLowerCase() === u.username.toLowerCase())),
      )
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader className="pb-1 text-left">
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-foreground">
            <UserPlus className="w-5 h-5 text-primary" />
            <span>{t('Tambah Teman')}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {t('Cari nama pengguna atau nama lengkap teman untuk mengirim permintaan.')}
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 flex items-center gap-2">
          <div className="flex items-center gap-1.5 shrink-0">
            <TopBarIconButton
              active={qrMode === 'show'}
              onClick={() => setQrMode((prev) => (prev === 'show' ? 'none' : 'show'))}
              className="h-10 w-10 rounded-lg"
              title={t('Tampilkan QR Code Saya')}
              aria-label={t('Tampilkan QR Code Saya')}
            >
              <QrCode className="w-4 h-4" />
            </TopBarIconButton>
            <TopBarIconButton
              active={qrMode === 'scan'}
              onClick={() => setQrMode((prev) => (prev === 'scan' ? 'none' : 'scan'))}
              className="h-10 w-10 rounded-lg"
              title={t('Pindai QR Code Teman')}
              aria-label={t('Pindai QR Code Teman')}
            >
              <ScanLine className="w-4 h-4" />
            </TopBarIconButton>
          </div>

          <form onSubmit={handleSearch} className="flex-1 min-w-0">
            <div className="relative flex items-center rounded-lg bg-background border border-border focus-within:border-primary/80 transition-colors p-1 shadow-2xs">
              <Search className="w-4 h-4 text-muted-foreground ml-2 shrink-0" />
              <Input
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  setQrMode('none');
                  if (!val.trim()) {
                    setHasSearched(false);
                    setSearchResults([]);
                  }
                }}
                placeholder={t('Ketik username atau nama, lalu tekan Enter...')}
                className="border-0 bg-transparent shadow-none focus-visible:ring-0 text-xs px-2.5 h-8 placeholder:text-muted-foreground/60 flex-1 text-foreground"
                autoFocus
              />
              <Button
                type="submit"
                disabled={!query.trim() || isSearching}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold text-xs h-8 px-3.5 shrink-0 transition-all cursor-pointer disabled:opacity-50"
              >
                {isSearching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : t('Cari')}
              </Button>
            </div>
          </form>
        </div>

        {/* Results / QR / Empty View */}
        <div className="mt-3 min-h-[140px] max-h-[320px] overflow-y-auto custom-scrollbar">
          {qrMode === 'show' ? (
            <div className="flex flex-col items-center justify-center py-4 text-center space-y-3">
              <div className="p-3 rounded-2xl bg-qr-bg border border-border shadow-sm">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="QR Code Pertemanan" className="w-40 h-40 object-contain" />
                ) : (
                  <div className="w-40 h-40 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  </div>
                )}
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-foreground">
                  {currentUser?.name || currentUser?.firstName ? (
                    <DisplayNameText
                      name={currentUser.name || currentUser.firstName}
                      userId={currentUser.id}
                    />
                  ) : (
                    t('Akun Saya')
                  )}
                </p>
                <p className="text-[11px] text-muted-foreground">{formatUsername(myHandle)}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  navigator.clipboard?.writeText(myQrPayload);
                  setQrCopied(true);
                  toast.success(t('Kode teman disalin!'));
                  setTimeout(() => setQrCopied(false), 2000);
                }}
                className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer"
              >
                {qrCopied ? <Check className="w-3.5 h-3.5 text-success-text" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{qrCopied ? t('Tersalin') : t('Salin Kode Teman')}</span>
              </Button>
            </div>
          ) : qrMode === 'scan' ? (
            <div className="flex flex-col items-center justify-center py-2 space-y-3">
              {!scanError ? (
                <div className="relative w-full max-w-[260px] aspect-square rounded-xl overflow-hidden border border-border bg-scrim">
                  <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
                  <div className="absolute inset-6 border-2 border-primary/70 rounded-xl pointer-events-none" />
                </div>
              ) : (
                <div className="w-full p-3 rounded-xl bg-muted/40 border border-border text-center space-y-1.5">
                  <CameraOff className="w-6 h-6 mx-auto text-muted-foreground" />
                  <p className="text-[11px] text-muted-foreground leading-relaxed">{scanError}</p>
                </div>
              )}

              <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleScanImageFile}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 text-xs font-semibold gap-1.5 cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{t('Unggah Gambar QR')}</span>
                </Button>
                <div className="flex items-center gap-1.5 flex-1 min-w-0">
                  <Input
                    value={manualQrInput}
                    onChange={(e) => setManualQrInput(e.target.value)}
                    placeholder={t('Atau tempel kode/tautan QR...')}
                    className="h-8 text-xs bg-muted/40 border-border flex-1 min-w-0"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && manualQrInput.trim()) {
                        e.preventDefault();
                        void performSearch(manualQrInput);
                      }
                    }}
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={!manualQrInput.trim()}
                    onClick={() => void performSearch(manualQrInput)}
                    className="h-8 px-3 text-xs font-semibold bg-primary text-primary-foreground cursor-pointer shrink-0"
                  >
                    {t('Cari')}
                  </Button>
                </div>
              </div>
            </div>
          ) : isSearching ? (
            <div className="flex flex-col items-center justify-center py-8 text-center gap-2 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin text-primary" />
              <p className="text-xs">{t('Mencari pengguna...')}</p>
            </div>
          ) : hasSearched && searchResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
              <div className="w-12 h-12 rounded-xl bg-muted/40 flex items-center justify-center mb-2.5">
                <AlertCircle className="w-6 h-6 text-muted-foreground/60" />
              </div>
              <h4 className="text-xs font-semibold text-foreground mb-1">{t('Pengguna Tidak Ditemukan')}</h4>
              <p className="text-[11px] max-w-xs leading-relaxed text-muted-foreground/80">
                {t('Tidak ada pengguna yang cocok dengan nama atau username')} "{searchedQuery || query}". {t('Coba periksa kembali ejaannya.')}
              </p>
            </div>
          ) : hasSearched && searchResults.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider px-1 pb-1">
                {t('Hasil Pencarian')} ({searchResults.length})
              </p>
              {searchResults.map((user) => {
                const isMe = currentUser && (user.id === currentUser.id || user.email === currentUser.email);
                const isFriend = isUserFriend(user);
                const isPending = isUserPending(user);
                const isSendingThis = sendingId === user.id;

                return (
                  <div
                    key={user.id}
                    className="flex items-center justify-between p-2 rounded-lg bg-card/80 hover:bg-accent/40 border border-border/40 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 pr-2">
                      <Avatar className="w-9 h-9 shrink-0 border border-border/50">
                        {user.avatar ? <AvatarImage src={user.avatar} alt={user.name} /> : null}
                        <AvatarFallback className="text-xs font-bold bg-primary/10 text-primary">
                          {user.name.slice(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <DisplayNameText
                          as="p"
                          name={user.name}
                          userId={user.id}
                          className="text-xs font-semibold text-foreground truncate"
                        />
                        <p className="text-[11px] text-muted-foreground truncate">
                          {formatUsername(user.username || user.email?.split('@')[0] || user.id.slice(0, 8))}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isMe ? (
                        <span className="text-[11px] font-medium text-muted-foreground/70 px-2 py-1 bg-muted/40 rounded border border-border/40">
                          {t('Akun Anda')}
                        </span>
                      ) : isFriend ? (
                        <span className="text-[11px] font-medium text-primary px-2.5 py-1 bg-primary/10 rounded border border-primary/20 flex items-center gap-1">
                          <Check className="w-3 h-3" />
                          {t('Teman')}
                        </span>
                      ) : isPending ? (
                        <span className="text-[11px] font-medium text-warning-text px-2.5 py-1 bg-warning/10 rounded border border-warning/20 flex items-center gap-1">
                          <UserCheck className="w-3 h-3" />
                          {t('Terkirim')}
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          onClick={() => handleSendRequest(user)}
                          disabled={isSendingThis || isAddingFriend}
                          className="h-7 px-3 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer transition-all"
                        >
                          {isSendingThis ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <>
                              <UserPlus className="w-3 h-3 mr-1" />
                              {t('Tambah')}
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-5 text-center text-muted-foreground">
              <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary mb-2">
                <Sparkles className="w-5 h-5" />
              </div>
              <p className="text-xs font-semibold text-foreground mb-0.5">{t('Mulai Mencari Teman')}</p>
              <p className="text-[11px] max-w-xs leading-relaxed text-muted-foreground/80">
                {t('Ketik nama pengguna atau nama lengkap teman di kolom pencarian di atas, lalu tekan Enter atau klik Cari.')}
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
