export const ATLAS_AGENT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'launch_application',
      description:
        'Buka atau luncurkan aplikasi Anticeil (Atlas Copilot, YouTube Watch Together, Jamspace Whiteboard, Anticeil Chess, Share Screen) atau buka halaman daftar Aplikasi.',
      parameters: {
        type: 'object',
        properties: {
          appId: {
            type: 'string',
            enum: ['watch-together', 'jamspace-whiteboard', 'whiteboard', 'anticeil-chess', 'chess', 'share-screen', 'screenshare', 'anticeil-flow', 'anticeil-platform', 'apps-view'],
            description:
              'ID aplikasi: "watch-together" untuk YouTube Watch Together, "whiteboard" atau "jamspace-whiteboard" untuk Jamspace Whiteboard, "chess" atau "anticeil-chess" untuk Anticeil Chess, "screenshare" atau "share-screen" untuk Berbagi Layar, "anticeil-flow" untuk Anticeil Flow, "apps-view" untuk membuka halaman daftar Aplikasi.',
          },
          appName: {
            type: 'string',
            description: 'Nama aplikasi dalam tampilan UI',
          },
          mode: {
            type: 'string',
            enum: ['standalone', 'channel', 'navigation'],
            description: 'Mode buka: "standalone" (layar penuh tanpa channel), "channel" (di dalam saluran), atau "navigation" (pindah ke halaman aplikasi).',
          },
        },
        required: ['appId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_direct_message',
      description:
        'Kirim atau balas pesan langsung (Direct Message / DM) secara pribadi ke seorang teman atau pengguna.',
      parameters: {
        type: 'object',
        properties: {
          recipient: {
            type: 'string',
            description: 'Nama pengguna, username (misal @faiz), atau ID akun yang dituju.',
          },
          content: {
            type: 'string',
            description: 'Isi teks pesan yang ingin dikirimkan.',
          },
        },
        required: ['recipient', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'send_colony_channel_message',
      description:
        'Kirim pesan ke saluran/channel teks tertentu di dalam suatu colony/colony komunitas.',
      parameters: {
        type: 'object',
        properties: {
          colonyName: {
            type: 'string',
            description: 'Nama colony atau colony tujuan (contoh: "Tech", "as", "General")',
          },
          channelName: {
            type: 'string',
            description: 'Nama saluran/channel tujuan (contoh: "general", "pengumuman", "asx")',
          },
          content: {
            type: 'string',
            description: 'Isi pesan teks yang ingin dikirimkan ke saluran.',
          },
        },
        required: ['colonyName', 'channelName', 'content'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'github_mcp_action',
      description:
        'Jalankan tool MCP GitHub menggunakan akun GitHub yang terhubung (list_repos, search_code, get_file_contents, list_issues, create_issue, list_pull_requests).',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list_repos', 'search_code', 'get_file_contents', 'list_issues', 'create_issue', 'list_pull_requests'],
            description: 'Aksi MCP GitHub yang ingin dijalankan.',
          },
          owner: { type: 'string', description: 'Pemilik repo / organisasi (contoh: mfaizasysyauqi).' },
          repo: { type: 'string', description: 'Nama repositori (contoh: anticeil).' },
          path: { type: 'string', description: 'Path file untuk get_file_contents.' },
          query: { type: 'string', description: 'Kata kunci pencarian untuk search_code.' },
          title: { type: 'string', description: 'Judul issue untuk create_issue.' },
          body: { type: 'string', description: 'Isi/deskripsi issue untuk create_issue.' },
        },
        required: ['action'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_meeting_notes',
      description:
        'Cari catatan meeting milik pengguna yang tersimpan di Atlas Notetaker berdasarkan kata kunci (judul, ringkasan, topik, keputusan, action item, atau isi transkrip).',
      parameters: {
        type: 'object',
        properties: {
          query: {
            type: 'string',
            description: 'Kata kunci pencarian, misal "budget marketing" atau "proposal klien".',
          },
          limit: {
            type: 'number',
            description: 'Jumlah maksimum hasil (default 5).',
          },
        },
        required: ['query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_meeting_note',
      description:
        'Ambil isi lengkap satu catatan meeting (ringkasan, keputusan, action item, pertanyaan terbuka) beserta transkrip opsional, berdasarkan id meeting hasil pencarian.',
      parameters: {
        type: 'object',
        properties: {
          meetingId: {
            type: 'string',
            description: 'ID meeting, didapat dari hasil search_meeting_notes.',
          },
          includeTranscript: {
            type: 'boolean',
            description: 'Sertakan transkrip ber-timestamp bila true.',
          },
        },
        required: ['meetingId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'organize_folders',
      description:
        'Usulkan pengelompokan teman, Group DM, atau colony ke dalam folder (list) yang rapi. Tool ini hanya menyiapkan rencana; pengguna harus menyetujui sebelum diterapkan.',
      parameters: {
        type: 'object',
        properties: {
          folders: {
            type: 'array',
            description: 'Daftar folder yang diusulkan, maksimal 6.',
            items: {
              type: 'object',
              properties: {
                name: {
                  type: 'string',
                  description: 'Nama folder, misal "Prioritas", "Keluarga", atau "Kerja".',
                },
                items: {
                  type: 'array',
                  items: { type: 'string' },
                  description: 'ID atau nama teman, Group DM, atau colony yang masuk folder ini.',
                },
              },
              required: ['name', 'items'],
            },
          },
          summary: {
            type: 'string',
            description: 'Alasan singkat pengelompokan dalam satu kalimat.',
          },
        },
        required: ['folders'],
      },
    },
  },
];
