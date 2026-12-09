# Jembatan Blender MCP

Bundle konfigurasi ini menambahkan satu server MCP ke DeepSeek Harness: `blender`. Tool dari server tersebut tampil sebagai `mcp__blender__<nama>`, sama seperti MCP server lain di DSH.

## Cara kerja

- Transport `stdio`, perintah `C:/Users/ACER/AppData/Local/hermes/bin/uvx.EXE` dengan argumen `mcp-for-blender` — konfigurasi yang sama dengan yang dipakai Antigravity di `~/.gemini/config/mcp_config.json`.
- DSH melakukan negosiasi singkat lalu menyinkronkan daftar tool saat startup. `failOnStartupError` dimatikan supaya kegagalan server tidak menggagalkan sesi.
- `toolCallTimeoutMs` 180 detik, karena operasi Blender (render, simpan, eksekusi script) bisa lama.

## Prasyarat

1. Blender 5.3 terpasang (`C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`).
2. Addon `blender_mcp.py` aktif di Blender (`Edit > Preferences > Add-ons`).
3. Panel **BlenderMCP** di 3D Viewport dibuka dan server MCP dijalankan (tombol connect), karena server `mcp-for-blender` berkomunikasi dengan Blender lewat socket lokal, bukan dengan membuka Blender sendiri.

## Batasan

- Blender harus sudah terbuka dan server addon aktif saat tool dipanggil; kalau tidak, panggilan tool akan gagal meskipun servernya terhubung.
- Satu instance Blender per mesin, port default 9876.
- Kalau server gagal start saat instalasi, sesi tetap jalan tanpa tool `mcp__blender__*`; perbaiki penyebabnya lalu reload konfigurasi atau restart DSH.
