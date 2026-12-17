export const launchApplication = {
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
            enum: ['watch-together', 'jamspace-whiteboard', 'whiteboard', 'anticeil-chess', 'chess', 'share-screen', 'screenshare', 'anticeil-flow', 'anticeil-platform', 'antapps-view'],
            description:
              'ID aplikasi: "watch-together" untuk YouTube Watch Together, "whiteboard" atau "jamspace-whiteboard" untuk Jamspace Whiteboard, "chess" atau "anticeil-chess" untuk Anticeil Chess, "screenshare" atau "share-screen" untuk Berbagi Layar, "anticeil-flow" untuk Anticeil Flow, "antapps-view" untuk membuka halaman daftar Aplikasi.',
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
  };
