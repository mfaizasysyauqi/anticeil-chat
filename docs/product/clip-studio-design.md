# Clip Studio - Rancangan Schema & Kontrak Step

Status: rancangan. Validator DAG sudah diimplementasikan di
`server_elixir/lib/anticeil/features/studio/domain/template_definition.ex`.

## Scope MVP

Satu template unggulan: video panjang -> 3-5 klip pendek + subtitle + hook -> opsional publish.

## Model Data

```sql
CREATE TABLE IF NOT EXISTS studio_template (
  id VARCHAR(21) PRIMARY KEY,
  owner_id VARCHAR(21) NOT NULL,
  name VARCHAR NOT NULL,
  description TEXT,
  category VARCHAR NOT NULL DEFAULT 'creator',
  visibility VARCHAR NOT NULL DEFAULT 'private', -- private | unlisted | public
  current_version INTEGER NOT NULL DEFAULT 1,
  definition JSONB NOT NULL,
  created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  deleted TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS studio_template_version (
  id VARCHAR(21) PRIMARY KEY,
  template_id VARCHAR(21) NOT NULL,
  version INTEGER NOT NULL,
  definition JSONB NOT NULL,
  created_by VARCHAR(21) NOT NULL,
  created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (template_id, version)
);

CREATE TABLE IF NOT EXISTS studio_run (
  id VARCHAR(21) PRIMARY KEY,
  template_id VARCHAR(21) NOT NULL,
  template_version INTEGER NOT NULL,
  user_id VARCHAR(21) NOT NULL,
  status VARCHAR NOT NULL DEFAULT 'queued',
  input JSONB NOT NULL DEFAULT '{}',
  context JSONB NOT NULL DEFAULT '{}',
  quote JSONB,
  dew_charged INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  started TIMESTAMP WITH TIME ZONE,
  finished TIMESTAMP WITH TIME ZONE
);

CREATE TABLE IF NOT EXISTS studio_step_run (
  id VARCHAR(21) PRIMARY KEY,
  run_id VARCHAR(21) NOT NULL,
  step_id VARCHAR NOT NULL,
  kind VARCHAR NOT NULL,
  status VARCHAR NOT NULL DEFAULT 'pending',
  attempt INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  input JSONB,
  output JSONB,
  lease_until TIMESTAMP WITH TIME ZONE,
  idempotency_key VARCHAR NOT NULL,
  dew_cost INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  started TIMESTAMP WITH TIME ZONE,
  finished TIMESTAMP WITH TIME ZONE,
  UNIQUE (run_id, step_id)
);

CREATE TABLE IF NOT EXISTS studio_artifact (
  id VARCHAR(21) PRIMARY KEY,
  run_id VARCHAR(21) NOT NULL,
  step_run_id VARCHAR(21),
  kind VARCHAR NOT NULL, -- video | subtitle | thumbnail | transcript | json
  url TEXT NOT NULL,
  mime VARCHAR,
  bytes BIGINT,
  created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_studio_step_run_claim
  ON studio_step_run (status, lease_until);
CREATE INDEX IF NOT EXISTS idx_studio_run_user ON studio_run (user_id, created DESC);
CREATE INDEX IF NOT EXISTS idx_studio_artifact_run ON studio_artifact (run_id);
```

## Kontrak Step

Definisi template (JSON):

```json
{
  "name": "clip-basic",
  "description": "Video panjang jadi klip pendek siap upload",
  "steps": [
    { "id": "extract", "kind": "render", "uses": "studio.extract_audio",
      "params": { "runtime": "server" } },
    { "id": "transcribe", "kind": "connector", "uses": "stt", "dependsOn": ["extract"],
      "params": { "language": "auto" } },
    { "id": "select", "kind": "agent", "uses": "atlas", "dependsOn": ["transcribe"],
      "params": { "maxClips": 5, "style": "hook" } },
    { "id": "approve", "kind": "approval", "dependsOn": ["select"] },
    { "id": "render", "kind": "render", "uses": "studio.render_clips",
      "dependsOn": ["approve"], "params": { "resolution": "1080p", "runtime": "auto" },
      "retry": { "maxAttempts": 2, "backoffSeconds": 30 }, "timeoutSeconds": 1800 },
    { "id": "publish", "kind": "connector", "uses": "youtube.upload",
      "dependsOn": ["render"], "params": { "privacy": "unlisted" } },
    { "id": "report", "kind": "agent", "uses": "atlas", "dependsOn": ["publish"] }
  ]
}
```

Aturan validasi (sudah diimplementasikan):
- `id` unik, slug `[a-z0-9][a-z0-9_-]{1,63}`.
- `kind` salah satu: `agent | connector | desktop | approval | render`.
- `dependsOn` array id yang ada, DAG tanpa siklus.
- Normalisasi menambahkan `dependsOn: []` jika kosong.

## State Machine

Run: `queued -> running -> (waiting_approval | waiting_desktop) -> running -> succeeded | failed | canceled`

Step: `pending -> running -> succeeded | failed -> retrying -> running`, plus `skipped`, `canceled`.

## Eksekusi & Klaim

Klaim step dengan pola yang sudah dipakai project:

```sql
UPDATE studio_step_run
SET status = 'running', attempt = attempt + 1,
    lease_until = NOW() + interval '5 minutes', started = COALESCE(started, NOW())
WHERE id = (
  SELECT id FROM studio_step_run
  WHERE status IN ('pending', 'retrying') AND (lease_until IS NULL OR lease_until < NOW())
  ORDER BY created
  FOR UPDATE SKIP LOCKED
  LIMIT 1
)
RETURNING *;
```

- Heartbeat memperpanjang `lease_until` selama step jalan.
- Lease habis -> step dikembalikan ke `retrying` oleh sweeper.
- `idempotency_key` = `run_id:step_id` (atau `run_id:step_id:attempt` untuk step non-idempotent).
- Backoff eksponensial berdasarkan `attempt`.

## Penagihan Dew

- Quote dihitung saat run dibuat: `StudioPricing.quote/1` -> disimpan di `studio_run.quote`.
- Ditagih per step yang memakai compute (`render`, dubbing), bukan sekali di awal:
  `Dew.spend_shop_dew(user_id, cost)` dengan kunci idempoten `studio_step_run.id` di metadata.
- Step gagal sebelum menghasilkan artifact -> tidak ditagih (atau refund kredit).
- Desktop render memakai tarif 50%.

## API

| Method | Path | Fungsi |
| --- | --- | --- |
| POST | `/v1/studio/templates` | Simpan template (validasi DAG) |
| POST | `/v1/studio/templates/builtin` | Seed template Clip Studio bawaan |
| GET | `/v1/studio/templates` | Galeri milik user |
| GET | `/v1/studio/templates/:id` | Detail + versi |
| POST | `/v1/studio/templates/:id/runs` | Buat run dari template + input |
| GET | `/v1/studio/runs` | Riwayat run user (`?templateId=`) |
| GET | `/v1/studio/runs/:id` | Status run + step + artifact |
| POST | `/v1/studio/runs/:id/cancel` | Batalkan |
| POST | `/v1/studio/runs/:id/steps/:stepId/retry` | Retry step gagal |
| POST | `/v1/studio/runs/:id/steps/:stepId/approve` | Setujui step approval |
| POST | `/v1/studio/runs/:id/steps/:stepId/result` | Kirim hasil step desktop |
| GET | `/v1/studio/runs/:id/steps/:stepId/artifact?key=` | Unduh/tampilkan artifact |
| POST | `/v1/studio/uploads` | Upload video sumber (multipart) |

Event realtime (PubSub): `studio:run:<id>` -> `step_started`, `step_finished`, `approval_required`, `desktop_required`, `run_finished`.

## Step Desktop

1. Runner menemukan step `desktop`/`render` dengan runtime desktop.
2. Kirim perintah ke desktop agent (WebSocket, user sudah pair via QR):
   `{ "type": "studio_step", "stepRunId": "...", "command": "blender.render", "params": {...} }`.
3. Desktop mengirim progress + artifact URL.
4. Timeout -> step `failed`, run bisa dilanjutkan atau diulang.
5. Keamanan: perintah dari allowlist (`blender.render`, `ffmpeg.cut`), bukan shell bebas; user melihat perintah sebelum approve.

## UI Contract

- Template detail: daftar step linear + parameter + connector yang dibutuhkan + syarat desktop + estimasi Dew.
- Sebelum run: plan preview yang bisa diubah parameternya.
- Saat run: timeline step (bukan node editor).
- Setelah run: artifact per step, retry, replay.

## Status Implementasi

Sudah ada dan teruji:

- Tabel + runner DAG (`Anticeil.Features.Studio.Runner`) dengan klaim `FOR UPDATE SKIP LOCKED`, retry, approval, cancel, riwayat.
- API template/run/upload/artifact/result dan worker OTP.
- Handler: `render` (extract audio, cut clip, burn subtitle), `render:cut_selected_clips`, `render:write_subtitles`, `connector:transcribe`, `agent:select_clips`, `approval`, `desktop`.
- Template Clip Studio bawaan 6 step: extract -> transcribe -> select -> subtitles -> cut (dengan burn) -> approve.
- Klien STT (Groq/OpenAI) dan pemilih klip LLM, keduanya injectable untuk test.
- UI `/studio`: galeri, detail, form run (upload + progress), riwayat, timeline, approve/retry/cancel, buka artifact.
- Desktop: command Tauri `run_studio_step` (allowlist `ffmpeg.cut`, `blender.render`) dan listener `studio_step` di webview.

Belum diverifikasi penuh:

- `cargo test` untuk `src-tauri` belum bisa jalan di mesin dev ini karena instalasi Windows SDK tidak lengkap (`rpcdce.h` hilang dari SDK 10.0.22621.0). Kode Rust sudah ter-parse valid dan konsisten dengan konvensi file, tapi belum dikompilasi.
- Stub key STT/LLM nyata tidak tersedia di sesi pengembangan; pipeline diuji dengan klien ter-inject.

## Di luar scope MVP

- Marketplace template, fork template, rating.
- Node editor penuh.
- Multi-user collaboration pada satu run.
- Trigger otomatis (schedule/webhook) - menyusul setelah run manual stabil.
