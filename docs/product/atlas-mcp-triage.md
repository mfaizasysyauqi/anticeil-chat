# Atlas MCP Triage

Status: sebagian diimplementasikan (22 Des 2026). Endpoint MCP remote, API key berscope, dan OAuth authorization server sudah ada di anticeil-chat; lihat **Status implementasi** di bawah.

## Status implementasi (2026-12-22)

Selesai:

- Endpoint MCP remote di anticeil-chat: `POST /mcp` dan `/api/mcp`, SSE streamable HTTP, `initialize`, `ping`, `tools/list`, `tools/call`, notifikasi, batch, `Mcp-Session-Id`, dan fallback `server/discover`.
- Auth: API key permanen berscope (`atc_`), access token OAuth (`atm_`), cookie/JWT. Guard REST menolak API key read-only untuk metode tulis.
- OAuth authorization server: metadata discovery (RFC 8414/9728), DCR, CIMD, halaman consent dengan pemilihan scope, PKCE S256, token + refresh rotation, revoke.
- Tool read-only yang sudah diekspos: `anticeil_get_me`, `anticeil_list_colonies`, `anticeil_list_channels`, `anticeil_get_messages`, `anticeil_list_threads`, `anticeil_get_thread`.
- Plugin Codex di repo `anticeil-plugins`; terhubung di Codex dan Claude Code.

Belum:

- Gelombang 1 sisanya: meeting notes (`notes_search`, `notes_get`), konektor baca (calendar, notion, gmail, drive, sheets, docs, slides, youtube), `messages_search`, `friends_list`, `kanban_list`, `memories_search`.
- Gelombang 2: tool tulis dengan konfirmasi.
- Deploy produksi (CI), submission connector Claude/direktori ChatGPT, extension Gemini.
- Scope per tool di REST masih kasar (hanya read vs write).

Arah yang dibahas di sini hanya satu: **asisten web → Anticeil**. Arah sebaliknya (Atlas memakai MCP server eksternal) sudah berjalan di `server_elixir/lib/anticeil/features/connectors/data/clients/mcp_client.ex`, kini termasuk OAuth.

Sumber triage:

- `src/shared/contracts/atlas-agent/index.ts` - daftar tool dan argumennya.
- `src/shared/hooks/atlas/use-atlas-tool-execution.ts` - eksekusi tool di client.
- `src/shared/hooks/atlas/tool-execution/integration-branches.ts` - tool konektor memanggil REST Elixir.

## Legenda

**Scope** - batas consent OAuth, per keluarga resource, bukan per tool:

`chat:read` `chat:write` `colonies:read` `notes:read` `calendar:read` `calendar:write` `notion:read` `notion:write` `gmail:read` `drive:read` `sheets:read` `sheets:write` `docs:read` `docs:write` `slides:read` `slides:write` `youtube:read` `github:read` `github:write` `folders:write` `apps:launch` `mcp:proxy`

**Risiko** - `Baca` / `Tulis` / `Berisiko` (hapus atau dampak luas) / `UI-only` / `Rantai kepercayaan` (memproxikan server MCP lain).

**Ekspos** - `Ya` / `Ya+konfirmasi` / `Tidak` / `Jangan`.

## Tabel triage

| # | Tool Atlas | Scope | Risiko | Ekspos via MCP? | Versi MCP yang disarankan |
| --- | --- | --- | --- | --- | --- |
| 1 | `send_direct_message` | `chat:write` | Tulis | Ya+konfirmasi (gelombang 2) | `messages_send_dm { recipientId, content }`; jangan terima nama, tambahkan `friends_list` / `users_search` untuk resolusi |
| 2 | `send_colony_channel_message` | `chat:write` | Tulis | Ya+konfirmasi (gelombang 2) | `messages_send_channel { channelId, content }` + `colonies_list`, `channels_list`; resolusi nama colony/channel dipindah ke server |
| 3 | `launch_application` | `apps:launch` | UI-only | Tidak | Tidak ada padanan; asisten web tidak punya UI Anticeil untuk membuka app |
| 4 | `organize_folders` | `folders:write` | Tulis + UI-only | Tidak | Tidak ada padanan server (state sidebar client). Bila perlu, nanti `folders_list` read-only |
| 5 | `search_meeting_notes` | `notes:read` | Baca | Ya | `notes_search { query, limit }` |
| 6 | `get_meeting_note` | `notes:read` | Baca | Ya | `notes_get { meetingId, includeTranscript }` |
| 7 | `github_mcp_action` | `github:read` / `github:write` | Tulis + rantai | Opsional, prioritas rendah | Jangan mirror penuh; asisten luar sudah punya konektor GitHub sendiri. Berguna hanya bila kredensial GitHub ada di Anticeil: `github_search_repos`, `github_get_file` (read dulu) |
| 8 | `calendar_action` | `calendar:read` / `calendar:write` | Baca (list/search/get), Tulis (create) | Ya; create Ya+konfirmasi | Pecah: `calendar_list_events`, `calendar_search_events`, `calendar_get_event`, `calendar_create_event` |
| 9 | `notion_action` | `notion:read` / `notion:write` | Baca; Tulis (create/append/update) | Ya; tulis Ya+konfirmasi | Pecah: `notion_search`, `notion_get_page`, `notion_list_comments`, `notion_create_page`, `notion_append_content`, `notion_update_title` |
| 10 | `youtube_action` | `youtube:read` | Baca | Ya | Agregator read `youtube_read { action, ... }` atau lima tool read terpisah |
| 11 | `gmail_action` | `gmail:read` | Baca | Ya | `gmail_search { query, maxResults }`, `gmail_get_message { messageId }`, `gmail_list_labels` |
| 12 | `drive_action` | `drive:read` | Baca | Ya | `drive_search`, `drive_get_file`, `drive_read_file`, `drive_list_files` |
| 13 | `sheets_action` | `sheets:read` / `sheets:write` | Baca; Tulis (write/append/create) | Ya; tulis Ya+konfirmasi | Pecah: `sheets_read_range`, `sheets_get_spreadsheet`, `sheets_write_range`, `sheets_append_rows`, `sheets_create_spreadsheet` |
| 14 | `docs_action` | `docs:read` / `docs:write` | Baca; Tulis (create/append/replace) | Ya; tulis Ya+konfirmasi | Pecah: `docs_get`, `docs_create`, `docs_append_text`, `docs_replace_text` |
| 15 | `slides_action` | `slides:read` / `slides:write` | Baca; Tulis (create/add) | Ya; tulis Ya+konfirmasi | Pecah: `slides_get`, `slides_create`, `slides_add_slide` |
| 16 | `mcp__<server>__<tool>` (MCP dinamis user) | `mcp:proxy` | Rantai kepercayaan | Jangan | Jangan diproxy lewat Anticeil; user menambahkan server itu langsung ke asistennya |

## Catatan per kelompok

- **Konektor (#8-#15) paling siap.** Semuanya sudah punya endpoint REST di Elixir (`/v1/connectors/*/action`), jadi MCP endpoint tinggal memanggil logika yang sama dengan identitas user OAuth.
- **#1, #2, #5, #6 belum punya padanan server penuh.** Hari ini dieksekusi lewat callback frontend (`onSendMessageToChannel`, `onSearchMeetingNotes`, dan seterusnya); MCP butuh endpoint server-side dulu.
- **#3 dan #4 jangan dipaksa.** Keduanya bergantung pada state UI client dan tidak akan pernah berhasil lewat MCP.
- **#16 jangan pernah diproxy.** Itu menjadikan Anticeil perantara kepercayaan server pihak ketiga dan menyembunyikan server mana yang benar-benar menjalankan tool.
- **Pecah agregator menjadi read dan write.** Satu tool `sheets_action` dengan enum aksi membuat scope tidak bisa dibatasi saat consent; `sheets_read_range` dan `sheets_write_range` terpisah memungkinkan OAuth memberi baca saja.

## Tool baru yang paling perlu untuk asisten luar

Konteks Atlas (`AiSystemContext`) tidak ikut lewat MCP, jadi asisten luar butuh tool discovery sebelum tool aksi berguna.

| Tool baru | Scope | Risiko | Mengapa perlu |
| --- | --- | --- | --- |
| `colonies_list` | `colonies:read` | Baca | Model luar harus tahu colony mana yang ada |
| `channels_list { colonyId }` | `colonies:read` | Baca | Resolusi channel sebelum baca/kirim |
| `messages_search { query, colonyId?, limit }` | `chat:read` | Baca | Nilai inti Anticeil |
| `thread_get { threadId }` | `chat:read` | Baca | Konteks percakapan |
| `friends_list` / `users_search` | `colonies:read` | Baca | Resolusi penerima DM |
| `kanban_list` / `kanban_create_task` | scope baru | Baca / Tulis | Menghubungkan obrolan ke Kanban |
| `flow_trigger { flowId, payload }` | scope baru | Tulis | Menghubungkan ke anticeil-flow |
| `memories_search` | scope baru | Baca | Konteks personal |

## Urutan pengerjaan

1. **Gelombang 1 - read-only, tanpa konfirmasi:** #5, #6, bagian baca #8-#15, plus `colonies_list`, `channels_list`, `messages_search`, `thread_get`.
2. **Gelombang 2 - write, dengan konfirmasi eksplisit:** #1, #2, aksi create/append/write di #8-#15.
3. **Tidak pernah:** #3, #4, #16.
4. **Opsional/nanti:** #7 bila kredensial GitHub di Anticeil menjadi sumber utama.

## Keputusan yang masih terbuka

- Callback OAuth di server Elixir atau di frontend (rekomendasi: server Elixir).
- Strategi registrasi client MCP: DCR otomatis atau `client_id` manual per provider.
- Penyimpanan dan enkripsi token OAuth (saat ini header MCP disimpan plaintext di KV per user).
- Apakah tool tulis butuh konfirmasi di sisi Anticeil atau cukup mengandalkan UI vendor.
- Posisi produk: apakah konektor ini melengkapi Atlas atau justru mengurangi pemakaian Atlas.
