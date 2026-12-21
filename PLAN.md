# Anticeil Product Plan

Status: draft, hasil diskusi arah produk. Aturan: setelah ini tidak ada pivot baru selama 90 hari.

## Positioning

Anticeil Studio - dari ide ke video siap upload, dengan Atlas sebagai sutradara. Komunitas (colony) sebagai distribusi dan retensi.

## Target Audience

1. **Early stage: konten kreator.** Fokus utama, semua energi produk ke sini.
2. **Setelah ada paid user: bisnis kecil** (POS, omnichannel, order/inventory).
3. **Terakhir: game** sebagai pelengkap komunitas, bukan produk kedua.

Prinsip: ekspansi hanya boleh searah dengan user yang sama. Kreator yang berjualan butuh operasional; gamer tidak.

## Hero Product: Anticeil Studio

| Antapp | Isi | Prioritas |
| --- | --- | --- |
| Clip Studio | Video panjang -> klip pendek + subtitle + hook | P0 |
| Cartoon Studio (Blender) | Template karakter/scene, render di desktop | P0 |
| Video Dubbing | Terjemah + TTS/voice clone ke bahasa target | P0 |
| End Card / Branding | Outro "dibuat dengan Anticeil" untuk konten sendiri | P0 |
| Publish Scheduler | Upload YouTube/TikTok/IG via connector + jadwal | P1 |
| Thumbnail & Caption Studio | Thumbnail, judul, deskripsi | P1 |
| Asset Library | Karakter, musik, template | P2 |
| Analytics-lite | Performa klip per platform | P2 |

## Komunitas (pendukung)

- **Live Translate / Live Dub** di text channel dulu, voice channel belakangan. Server-side default, desktop hanya opsi privasi.
- Colony, chat, voice/video tetap jadi fondasi.
- QR pairing untuk desktop agent.

## Dibekukan / diparkir

- Atlas Copilot interview (warm up + saran jawaban CV): sembunyikan dari katalog, bekukan development, ukur usage 2-3 bulan sebelum memutuskan hapus kode.
- Node editor ala Activepieces: tidak dibangun dulu. Template disusun oleh Atlas, user melihat plan preview + timeline step.

## Yang JANGAN dibuat dulu

- ERP penuh, akuntansi double-entry, HR, payroll, multi-gudang.
- Marketplace sendiri.
- Game baru sebelum ada paid user.
- Editor video penuh (bersaing dengan CapCut/Premiere).

## Arsitektur Singkat

- Runner template: Elixir (tabel `template`, `template_version`, `template_run`, `template_step_run` di Postgres, claim `FOR UPDATE SKIP LOCKED`, worker yang sudah ada).
- Step: `agent | connector | desktop | approval`.
- Konektor: MCP-first. Elixir untuk connector inti (YouTube upload, desktop agent, pembayaran). Pieces Activepieces hanya celah yang belum ada MCP, lewat adapter - bukan embedding penuh.
- Compute berat: `server_rust`.
- Desktop: Tauri, untuk step lokal (Blender) yang tidak bisa dijalankan server.

## Dependency yang Sedang Berjalan

- Verifikasi payment gateway memakai fork Activepieces di anticeil.com. Jangan ubah situs itu sampai approved.
- Turnstile aktif di auth setelah key dipasang.
- Verifikasi domain Resend untuk email auth.

## Metrik Keberhasilan (90 hari)

- Jumlah video yang diproses via Studio.
- Kredit Dew terpakai per user.
- Retensi mingguan kreator yang memakai Studio.
- Konversi ke paid user pertama.
- Usage antapp utilitas (untuk memutuskan hapus/tidak).

## Aturan Keputusan

- 90 hari tanpa pivot. Evaluasi dengan data di atas, bukan perasaan.
- Fitur baru hanya jika memperkuat "kreator membuat dan mempublikasikan konten".
- Antapp lain boleh ada di katalog, tapi tidak boleh jadi hero.

## Pertanyaan Terbuka

- Bentuk pricing Studio: kredit per render atau langganan?
- Model dub: voice default vs voice clone, dan biaya per menit.
- Marketplace template: kapan, dan bagaimana moderasi keamanan template desktop?
