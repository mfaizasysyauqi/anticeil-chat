# Product Requirement Document (PRD): Anticeil Flow (Activepieces Fork)

**Project Name:** Anticeil Flow  
**Base Repository:** Fork dari Activepieces Monorepo (`anticeil/`)  
**Tagline:** *Visual Automation Platform with Zero Server Costs — Powered by Activepieces, Cloudflare & Supabase*  
**Author:** Anticeil Team  
**Status:** In Development / Refactoring  
**Target Release:** v1.0.0-MVP  

---

## 1. Executive Summary & Vision

**Anticeil Flow** adalah platform otomasi visual berbasis fork langsung dari **Activepieces** yang dimodifikasi untuk berjalan secara **Serverless (Cloudflare + Supabase)** dengan biaya operasional **Rp 0**:
* **Frontend:** Memanfaatkan `packages/web` (React 19 + Vite + `@xyflow/react`) yang sudah ada di repo ini dan di-deploy langsung sebagai SPA ke **Cloudflare Pages**.
* **Authentication:** Mengganti GitHub OAuth menjadi **Google OAuth (via Supabase Auth)** untuk mempermudah onboarding pengguna non-developer (affiliate & content creator).
* **Database & Realtime:** Menggunakan **Supabase PostgreSQL** untuk menggantikan database lokal/VPS, serta memanfaatkan Supabase Realtime untuk pembaruan status canvas seketika.
* **Execution Engine:** Mengganti dispatcher GitHub Actions menjadi **Cloudflare Workflows & Workers** + **Cloudflare Browser Rendering** (`@cloudflare/puppeteer`).

---

## 2. Struktur Paket & Titik Modifikasi (Activepieces Monorepo)

Semua modifikasi dilakukan **langsung di dalam repo `anticeil/` yang ada saat ini**, tanpa membuat repository baru:

```
anticeil/
├── packages/
│   ├── web/                     --> [MODIFIKASI] React + Vite Frontend (Deploy ke Cloudflare Pages)
│   │   ├── src/app/routes/auth/ --> Switch login form ke Google OAuth (Supabase Auth SDK)
│   │   └── src/app/routes/flow/ --> Integrasi Supabase Realtime untuk status eksekusi node
│   ├── server/api/              --> [MODIFIKASI] Fastify / Cloudflare Worker Backend
│   │   ├── src/app/auth/        --> Handler Supabase JWT & Google OAuth verification
│   │   ├── src/app/database/    --> Koneksi ke Supabase PostgreSQL
│   │   └── src/app/workers/     --> Dispatcher ke Cloudflare Workflows (Gantikan github-dispatcher)
│   ├── pieces/                  --> [REUSE] 700+ Ekosistem Piece Activepieces bawaan
│   └── shared/                  --> [REUSE] Schema & Tipe Data Flow
```

---

## 3. Detail Modifikasi Komponen

### 3.1. Frontend (`packages/web`)
* **Build & Deploy:** Menggunakan script bawaan `npm run build` (`vite build`) yang menghasilkan static bundle di `dist/packages/web`, kemudian di-deploy ke **Cloudflare Pages**.
* **Auth Switch:** Tombol "Sign in with GitHub" diganti menjadi tombol utama **"Sign in with Google"** menggunakan `@supabase/supabase-js`.
* **Realtime Run Status:** Komponen Flow Canvas membaca event `postgres_changes` dari Supabase Realtime agar status node berubah warna secara live saat flow berjalan.

### 3.2. Authentication & Database (Supabase)
* **Supabase Auth:** Mengaktifkan Google OAuth provider.
* **Database Connection:** Backend terhubung ke Supabase PostgreSQL via connection pooling (port 6543 / 5432) atau direct Supabase Client.

### 3.3. Execution Engine (Cloudflare Workflows / Workers)
* **Gantikan GitHub Actions Dispatcher:** Modul `packages/server/api/src/app/github/github-dispatcher.ts` yang sebelumnya men-trigger `workflow_dispatch` digantikan dengan pemanggilan **Cloudflare Workflows API** atau **Cloudflare Worker Runner**.
* **Browser Automation:** Piece yang membutuhkan headless browser (seperti Shopee/TikTok scraper) diarahkan ke binding Cloudflare Browser Rendering (`@cloudflare/puppeteer`).

---

## 4. Alur Kerja Sistem (End-to-End)

```mermaid
graph TD
    A[User di Browser] -->|Login Google OAuth| B[Supabase Auth]
    A -->|Buka Canvas packages/web| C[Cloudflare Pages Frontend]
    C -->|Simpan Flow JSON / Config| D[(Supabase PostgreSQL)]
    C -->|Trigger Run Manual / Webhook| E[Cloudflare Worker Gateway]
    F[Cloudflare Cron Trigger] -->|Scheduled Trigger| E
    E -->|Mulai Eksekusi Step| G[Cloudflare Workflows Engine]
    G -->|Eksekusi Pieces| H[Activepieces Pieces Framework]
    G -->|Task Scraping| I[Cloudflare Browser Rendering]
    G -->|Update Status Step & Logs| D
    D -->|Supabase Realtime WebSockets| C
```

---

## 5. Rencana Aksi Modifikasi

1. **Konfigurasi Supabase Client di `packages/web`:**
   * Tambahkan inisialisasi Supabase (`@supabase/supabase-js`) untuk Google Login di halaman autentikasi.
2. **Koneksikan Database ke Supabase:**
   * Update konfigurasi environment `.env` di `packages/server/api` dengan `DATABASE_URL` Supabase Postgres.
3. **Refactor Runner / Dispatcher:**
   * Hapus dependensi terhadap GitHub REST API / GitHub Actions runner di `packages/server/api/src/app/github/`.
   * Sambungkan antrian tugas flow ke Cloudflare Workflows / Worker executor.
4. **Deploy Frontend ke Cloudflare Pages:**
   * Build `packages/web` menggunakan Vite dan arahkan output `dist/packages/web` ke Cloudflare Pages.
