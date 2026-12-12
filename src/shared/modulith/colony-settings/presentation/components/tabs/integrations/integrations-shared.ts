import { toast } from 'sonner';

export type TranslateFn = (key: string, params?: Record<string, any>) => string;

export const AVAILABLE_BOT_PERMISSIONS = [
  { id: 'Send Messages', label: 'Kirim Pesan', desc: 'Izinkan bot mengirim pesan respon otomatis di saluran teks.' },
  { id: 'Embed Links', label: 'Sematkan Tautan', desc: 'Izinkan bot menampilkan kartu informasi kaya, pratinjau, dan embed interaktif.' },
  { id: 'Attach Files', label: 'Lampirkan File', desc: 'Izinkan bot mengunggah gambar render, audio, atau aset file.' },
  { id: 'Use Slash Commands', label: 'Gunakan Perintah Slash', desc: 'Izinkan anggota koloni memicu perintah /slash bot ini di obrolan.' },
  { id: 'Connect & Speak', label: 'Terhubung & Berbicara', desc: 'Izinkan bot bergabung dan menyiarkan audio/musik ke saluran suara.' },
  { id: 'Manage Roles', label: 'Kelola Peran', desc: 'Izinkan bot menetapkan reaction-role otomatis ke anggota.' },
  { id: 'Kick Members', label: 'Keluarkan Anggota', desc: 'Izinkan modul auto-moderasi bot mengeluarkan anggota yang melanggar aturan.' },
];

export function copyText(value: string, toastMsg: string) {
  navigator.clipboard.writeText(value);
  toast.success(toastMsg);
}

// ── 1. Interactive Integrations Guide Dialog ────────────────────────────────
