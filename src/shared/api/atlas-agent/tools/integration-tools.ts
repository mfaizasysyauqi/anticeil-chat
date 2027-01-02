export const githubMcpAction = {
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
  };

export const calendarAction = {
    type: 'function',
    function: {
      name: 'calendar_action',
      description:
        'Baca dan buat Google Calendar milik pengguna yang terhubung: daftar event (hari ini, minggu ini, bulan ini, atau rentang waktu tertentu), cari event, ambil detail satu event, atau buat event baru.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list_events', 'search_events', 'get_event', 'create_event'],
            description:
              'Aksi Calendar: list_events, search_events, get_event, atau create_event.',
          },
          query: {
            type: 'string',
            description: 'Kata kunci pencarian untuk search_events.',
          },
          range: {
            type: 'string',
            enum: ['today', 'week', 'month'],
            description: 'Rentang waktu untuk list_events (default week).',
          },
          timeMin: {
            type: 'string',
            description: 'Awal rentang waktu RFC3339, opsional.',
          },
          timeMax: {
            type: 'string',
            description: 'Akhir rentang waktu RFC3339, opsional.',
          },
          maxResults: {
            type: 'number',
            description: 'Jumlah maksimum event (default 20, maksimum 50).',
          },
          eventId: {
            type: 'string',
            description: 'ID event untuk get_event.',
          },
          calendarId: {
            type: 'string',
            description: 'ID kalender, default "primary".',
          },
          summary: {
            type: 'string',
            description: 'Judul event untuk create_event.',
          },
          start: {
            type: 'string',
            description: 'Waktu mulai event RFC3339 untuk create_event, contoh 2026-12-15T10:00:00+07:00.',
          },
          end: {
            type: 'string',
            description: 'Waktu selesai event RFC3339; default 1 jam setelah start.',
          },
          description: {
            type: 'string',
            description: 'Deskripsi atau agenda event.',
          },
          location: {
            type: 'string',
            description: 'Lokasi event.',
          },
          attendees: {
            type: 'array',
            items: { type: 'string' },
            description: 'Daftar email peserta untuk create_event.',
          },
          createMeet: {
            type: 'boolean',
            description: 'Buat link Google Meet otomatis untuk event baru.',
          },
        },
        required: ['action'],
      },
    },
  };

export const notionAction = {
    type: 'function',
    function: {
      name: 'notion_action',
      description:
        'Baca dan tulis Notion milik pengguna yang terhubung: cari halaman, baca isi halaman, buat halaman baru, tambahkan konten, ubah judul, atau baca komentar.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['search', 'get_page', 'create_page', 'append_content', 'update_title', 'list_comments'],
            description:
              'Aksi Notion: search, get_page, create_page, append_content, update_title, atau list_comments.',
          },
          query: {
            type: 'string',
            description: 'Kata kunci untuk search.',
          },
          pageId: {
            type: 'string',
            description:
              'ID halaman untuk get_page, append_content, update_title, atau list_comments.',
          },
          parentPageId: {
            type: 'string',
            description: 'ID halaman induk untuk create_page.',
          },
          title: {
            type: 'string',
            description: 'Judul halaman untuk create_page atau update_title.',
          },
          content: {
            type: 'string',
            description: 'Isi teks untuk create_page atau append_content.',
          },
        },
        required: ['action'],
      },
    },
  };

export const youtubeAction = {
    type: 'function',
    function: {
      name: 'youtube_action',
      description:
        'Baca YouTube milik pengguna yang terhubung: info kanal, daftar video terbaru, statistik video, cari video, atau baca komentar.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['channel_info', 'list_videos', 'video_stats', 'search_videos', 'list_comments'],
            description:
              'Aksi YouTube: channel_info, list_videos, video_stats, search_videos, atau list_comments.',
          },
          query: {
            type: 'string',
            description: 'Kata kunci untuk search_videos.',
          },
          videoIds: {
            type: 'string',
            description: 'Satu atau beberapa ID video dipisahkan koma untuk video_stats.',
          },
          videoId: {
            type: 'string',
            description: 'ID video untuk list_comments.',
          },
          maxResults: {
            type: 'number',
            description: 'Jumlah maksimum hasil (default 10, maksimum 50).',
          },
        },
        required: ['action'],
      },
    },
  };

export const gmailAction = {
    type: 'function',
    function: {
      name: 'gmail_action',
      description:
        'Baca Gmail milik pengguna yang terhubung: daftar/cari pesan, baca isi satu pesan, atau daftar label.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list_messages', 'get_message', 'list_labels'],
            description: 'Aksi Gmail: list_messages, get_message, atau list_labels.',
          },
          query: {
            type: 'string',
            description: 'Kata kunci pencarian Gmail (sintaks Gmail, misal from:bos is:unread).',
          },
          messageId: {
            type: 'string',
            description: 'ID pesan untuk get_message, didapat dari list_messages.',
          },
          maxResults: {
            type: 'number',
            description: 'Jumlah maksimum pesan (default 5, maksimum 20).',
          },
        },
        required: ['action'],
      },
    },
  };

export const driveAction = {
    type: 'function',
    function: {
      name: 'drive_action',
      description:
        'Baca Google Drive milik pengguna yang terhubung: daftar file, cari file, ambil metadata, atau baca isi file teks/Docs/Sheets.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['list_files', 'search_files', 'get_file', 'read_file'],
            description: 'Aksi Drive: list_files, search_files, get_file, atau read_file.',
          },
          query: {
            type: 'string',
            description: 'Kata kunci nama/isi file untuk search_files.',
          },
          fileId: {
            type: 'string',
            description: 'ID file untuk get_file atau read_file, didapat dari list_files/search_files.',
          },
          maxResults: {
            type: 'number',
            description: 'Jumlah maksimum file (default 10, maksimum 50).',
          },
        },
        required: ['action'],
      },
    },
  };

export const sheetsAction = {
    type: 'function',
    function: {
      name: 'sheets_action',
      description:
        'Baca dan tulis Google Sheets milik pengguna yang terhubung: lihat metadata spreadsheet, baca range, tulis range, tambah baris, atau buat spreadsheet baru.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: [
              'get_spreadsheet',
              'read_range',
              'write_range',
              'append_rows',
              'create_spreadsheet',
            ],
            description:
              'Aksi Sheets: get_spreadsheet, read_range, write_range, append_rows, atau create_spreadsheet.',
          },
          spreadsheetId: {
            type: 'string',
            description: 'ID spreadsheet untuk aksi baca/tulis.',
          },
          range: {
            type: 'string',
            description: 'Range A1, contoh "Sheet1!A1:D10". Untuk append, cukup "Sheet1!A1".',
          },
          values: {
            type: 'array',
            items: { type: 'array', items: { type: 'string' } },
            description:
              'Baris data untuk write_range/append_rows, contoh [["Nama","Skor"],["Budi","90"]]. Angka boleh dikirim sebagai string.',
          },
          title: {
            type: 'string',
            description: 'Judul spreadsheet untuk create_spreadsheet.',
          },
        },
        required: ['action'],
      },
    },
  };

export const docsAction = {
    type: 'function',
    function: {
      name: 'docs_action',
      description:
        'Baca dan tulis Google Docs milik pengguna yang terhubung: baca isi dokumen, buat dokumen, tambahkan teks, atau ganti teks.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['get_document', 'create_document', 'append_text', 'replace_text'],
            description: 'Aksi Docs: get_document, create_document, append_text, atau replace_text.',
          },
          documentId: {
            type: 'string',
            description: 'ID dokumen untuk aksi baca/tulis.',
          },
          title: {
            type: 'string',
            description: 'Judul dokumen untuk create_document.',
          },
          text: {
            type: 'string',
            description: 'Teks yang ditambahkan untuk append_text.',
          },
          find: {
            type: 'string',
            description: 'Teks yang dicari untuk replace_text.',
          },
          replace: {
            type: 'string',
            description: 'Teks pengganti untuk replace_text.',
          },
        },
        required: ['action'],
      },
    },
  };

export const slidesAction = {
    type: 'function',
    function: {
      name: 'slides_action',
      description:
        'Baca dan tulis Google Slides milik pengguna yang terhubung: baca isi presentasi, buat presentasi, atau tambahkan slide dengan judul dan isi.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['get_presentation', 'create_presentation', 'add_slide'],
            description: 'Aksi Slides: get_presentation, create_presentation, atau add_slide.',
          },
          presentationId: {
            type: 'string',
            description: 'ID presentasi untuk aksi baca/tulis.',
          },
          title: {
            type: 'string',
            description: 'Judul presentasi atau slide baru.',
          },
          body: {
            type: 'string',
            description: 'Isi teks slide baru untuk add_slide.',
          },
        },
        required: ['action'],
      },
    },
  };

export const chromeBrowserAction = {
    type: 'function',
    function: {
      name: 'chrome_browser_action',
      description:
        'Otomatisasi browser Chrome lokal di Anticeil Desktop dengan live preview & kursor virtual: buka URL, klik elemen/koordinat, ketik teks, scroll, baca teks halaman, atau ambil screenshot.',
      parameters: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: ['open_url', 'click', 'type', 'scroll', 'read_page', 'screenshot'],
            description: 'Aksi browser Chrome lokal yang ingin dijalankan.',
          },
          url: {
            type: 'string',
            description: 'URL tujuan untuk open_url (contoh: https://google.com).',
          },
          selector: {
            type: 'string',
            description: 'CSS selector elemen target untuk click atau type.',
          },
          text: {
            type: 'string',
            description: 'Teks yang diketik untuk action type.',
          },
          x: {
            type: 'number',
            description: 'Koordinat X (opsional jika tidak memakai selector).',
          },
          y: {
            type: 'number',
            description: 'Koordinat Y (opsional jika tidak memakai selector).',
          },
          deltaY: {
            type: 'number',
            description: 'Jarak scroll vertikal dalam piksel untuk action scroll.',
          },
        },
        required: ['action'],
      },
    },
  };
