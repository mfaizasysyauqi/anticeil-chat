export const organizeFolders = {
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
  };
