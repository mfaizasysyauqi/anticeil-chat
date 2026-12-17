export const searchMeetingNotes = {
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
  };

export const getMeetingNote = {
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
  };
