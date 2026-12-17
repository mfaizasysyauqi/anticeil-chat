export const sendDirectMessage = {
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
  };

export const sendColonyChannelMessage = {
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
  };
