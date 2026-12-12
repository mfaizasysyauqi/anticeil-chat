# Modulith Event Map - Langkah 1 (Audit & Rancangan)

Status: **usulan, belum ada perubahan kode** (menunggu konfirmasi).

## 1. Hasil audit

### 1.1 Struktur runtime yang ada

| Runtime | Ada? | Catatan |
| --- | --- | --- |
| `src/` (React + Vite) | ya | 1384 file `.ts/.tsx/.css/.json` |
| `server_elixir/` (Phoenix) | ya | 230+ file, 302 test hijau |
| `server_rust/` | **tidak ada** | Yang ada `src-tauri/` (shell Tauri desktop). Perlu keputusan: buat `server_rust/` baru atau perlakukan `src-tauri` sebagai runtime Rust compute. |

### 1.2 God files (> 500 baris)

- **Frontend:** `src/index.css` = **1238 baris** (satu-satunya > 500 dari 1384 file).
  `src/App.tsx` = 237 baris (target objective < 200).
- **Elixir:** `mix check.line_limit --strict` = **OK**, tidak ada file > 500.
- **Rust:** belum ada `server_rust/`; `src-tauri/` perlu diukur terpisah dengan `wc -l`.

### 1.3 Cross-feature imports (pelanggaran aturan modulith)

**Frontend** - 154 edge lintas fitur. Teratas:

```
87  colony-settings -> chat
68  channels        -> chat
66  colonies        -> chat
51  voice           -> chat
29  user-settings   -> billing
26  apps            -> voice
25  colony-settings -> colonies
21  chat-input      -> chat
18  profile         -> shop
16  shop            -> profile
16  voice           -> copilot
15  profile         -> user-settings
```

**Elixir** - 37 edge (setelah mengabaikan pasangan nama folder/module yang sama, mis. `community -> Community`):

```
26  community -> users
13  community -> billing
11  users     -> community
... (edge lain tersebar antar fitur besar)
```

Temuan: hampir semua fitur frontend bergantung pada `chat` (UI dasar), sedangkan di Elixir ada saling ketergantungan `community <-> users` dan `community -> billing`.

### 1.4 Dependency melingkar (Elixir)

`mix check.cycles --strict` = **OK** (tidak ada siklus modul Elixir). Ini hanya berlaku di Elixir; TS dan Rust belum diperiksa.

## 2. Rancangan `AppEventMap` (frontend)

```ts
// src/core/events/eventBus.ts
import mitt, { type Emitter } from 'mitt';

export type AppEventMap = {
  // auth & session
  'auth:unauthorized': { status: number; path?: string };
  'auth:session-changed': { userId: string | null };

  // UI global
  'toast:show': { level: 'info' | 'success' | 'warning' | 'error'; message: string };

  // realtime / socket
  'realtime:connected': { sid: string };
  'realtime:disconnected': { reason: string };

  // voice -> copilot
  'voice:audio-frame': { channelId: string; speakerId: string; rms: number };
  'copilot:transcript': { sessionId: string; text: string; lang: string };

  // Rust compute bridge
  'rust:compute-request': { id: string; op: string; payload: unknown };
  'rust:compute-result': { id: string; ok: boolean; data?: unknown; error?: string };
};

export const eventBus: Emitter<AppEventMap> = mitt<AppEventMap>();
```

Aturan pemakaian:
- Fitur tidak boleh mengimpor `presentation/components` fitur lain; cukup `import { eventBus } from '@/core/events/eventBus'`.
- Event yang dipakai lintas fitur didaftarkan di `AppEventMap` (typed), bukan string bebas.
- Adapter di `data/` masing-masing fitur yang menerjemahkan event menjadi panggilan usecase.

## 3. PubSub topics (Elixir)

| Topic | Published by | Consumed by |
| --- | --- | --- |
| `anticeil:auth` | `features/auth` | web plugs, users |
| `anticeil:users` | `features/users` | community, auth |
| `anticeil:billing` | `features/billing` | community, notifications |
| `anticeil:community:<hubId>` | `features/community` | realtime, media |
| `anticeil:voice:<channelId>` | `features/voice` | copilot, community |
| `anticeil:copilot:<sessionId>` | `features/copilot` | realtime |
| `anticeil:media` | `features/media` | community |
| `anticeil:rust:compute` | usecases | Rust bridge |
| `anticeil:rust:result` | Rust bridge | subscribers per fitur |
| `anticeil:notifications:<userId>` | semua fitur | notifications |

Subscriber ditempatkan di `features/<fitur>/events/subscribers/` dan wajib hanya memanggil usecase fitur yang sama.

## 4. Kontrak Event Elixir <-> Rust

Envelope JSON standar (satu bentuk untuk semua transport):

```json
{
  "type": "compute.request | compute.result",
  "id": "01J...ULID",
  "op": "audio.transcribe | media.thumbnail | webrtc.dtls_hash | calc.chess",
  "payload": { "channelId": "ch_1", "input": "..." },
  "ok": null,
  "data": null,
  "error": null,
  "ts": "2026-12-12T00:00:00.000Z"
}
```

- `compute.request`: Elixir -> Rust.
- `compute.result`: Rust -> Elixir (membawa `id` yang sama untuk korelasi).
- Idempoten: Rust wajib mengembalikan hasil untuk setiap `id`, Elixir men-ack setelah subscriber memproses.
- Transport yang diusulkan: **Redis Streams** (Redis 7 sudah tersedia di deployment), dengan alternatif NATS bila ingin multi-node penuh. Elixir memakai `Redix`, Rust memakai `redis` crate.
- Transport yang berjalan sekarang: **stdio JSONL** (satu envelope per baris) lewat `Port` di `Anticeil.Shared.Compute.RustBridge`, sehingga worker bisa dipakai tanpa Redis. Kontrak envelope tidak berubah bila nanti pindah ke Redis Streams.

### Worker Rust (`server_rust`)

Format mengikuti fitur Elixir: `features/<fitur>/domain/` (murni) -> `data/` (mapping payload) -> `presentation/` (handler event). `features::handle/1` adalah router event-driven: masuk `compute.request`, keluar `compute.result`; fitur tidak memanggil fitur lain langsung.

| Op | Fitur Rust | Bagian yang tetap di Elixir |
| --- | --- | --- |
| `cv.extract`, `cv.summary` | `features/copilot` | panggilan LLM Groq dan cache KV |
| `content.detect_spam`, `content.classify_sensitivity` | `features/users` | pemuatan state/DB, audit incident, pesan API |


## 5. Rencana pemecahan file

| File | Sekarang | Rencana |
| --- | --- | --- |
| `src/index.css` | 1238 | pecah ke `src/styles/{tokens,base,animations,utilities}.css` (masing-masing < 500) dan `index.css` hanya `@import` |
| `src/App.tsx` | 237 | shell routing & providers saja (< 200), pindahkan sisanya ke `src/core/app/*` |
| `server_elixir/.../router.ex` | 429 | sudah dipecah per domain sebelumnya (`Routes.*`), tidak ada file > 500 |
| `server_rust/` | belum ada | buat struktur `core/`, `shared/`, `features/[fitur]/` saat runtime Rust didefinisikan |

## 6. Tahapan eksekusi yang diusulkan

1. **Fondasi event bus**: `src/core/events/eventBus.ts` (frontend), `anticeil/core/events/event_bus.ex` (Elixir, wrapper PubSub), dan `server_rust/src/core/events/event_bus.rs` (broadcast Tokio) bila `server_rust` dibuat.
2. **Split awal**: `index.css`, `App.tsx`, dan router Elixir.
3. **Migrasi per fitur**: hilangkan cross-feature import satu per satu (mulai dari `colony-settings/channels/colonies -> chat`, lalu `profile <-> shop`, `voice <-> copilot`), dengan test per langkah.
4. **Verifikasi**: `mix check.line_limit --strict`, `mix check.cycles --strict`, `mix test`, build TS, dan `cargo clippy -- -D warnings`.

## 7. Keputusan yang dibutuhkan sebelum menulis kode

1. **`server_rust/`**: buat project Rust baru sebagai compute engine, atau gunakan `src-tauri/` yang sudah ada? (Saat ini belum ada `server_rust/`.)
2. **Transport Elixir <-> Rust**: Redis Streams (Redis sudah tersedia) atau NATS (butuh service baru)?
3. **Cakupan split frontend**: boleh menyentuh semua 154 cross-feature import secara bertahap, atau hanya yang teratas (chat, profile/shop, voice/copilot) pada fase pertama?

Setelah tiga keputusan ini dikonfirmasi, eksekusi dimulai dari Langkah 2 (fondasi event bus + split awal).
