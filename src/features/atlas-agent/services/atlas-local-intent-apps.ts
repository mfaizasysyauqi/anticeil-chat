import type { AiToolCall } from '@/features/atlas-agent/domain/entities/index';
import type { LocalIntentResult } from './atlas-local-intent-types';

export function buildAppsIntent(prompt: string): LocalIntentResult | null {
  const toolCalls: AiToolCall[] = [];

  if (
    prompt.includes('applications') ||
    prompt.includes('activities') ||
    prompt.includes('aktivitas') ||
    prompt.includes('buka apps') ||
    prompt.includes('buka aplikasi') ||
    prompt === 'apps' ||
    prompt === 'aplikasi'
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_apps`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'apps-view',
          appName: 'Aplikasi',
          mode: 'navigation',
        }),
      },
      parsedArgs: {
        appId: 'apps-view',
        appName: 'Aplikasi',
        mode: 'navigation',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Membuka halaman **Aplikasi** untuk Anda.',
      toolCalls,
    };
  }

  if (
    prompt.includes('whiteboard') ||
    prompt.includes('jamspace') ||
    prompt.includes('papan tulis') ||
    prompt.includes('coret')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'jamspace-whiteboard',
          appName: 'Jamspace Whiteboard',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'jamspace-whiteboard',
        appName: 'Jamspace Whiteboard',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Baik, saya siapkan papan tulis **Jamspace Whiteboard** untuk Anda dalam mode standalone.',
      toolCalls,
    };
  }

  if (
    prompt.includes('youtube') ||
    prompt.includes('watch together') ||
    prompt.includes('nonton') ||
    prompt.includes('video')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'watch-together',
          appName: 'YouTube Watch Together',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'watch-together',
        appName: 'YouTube Watch Together',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Meluncurkan **YouTube Watch Together** untuk menonton video bersama.',
      toolCalls,
    };
  }

  if (prompt.includes('chess') || prompt.includes('catur')) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'anticeil-chess',
          appName: 'Anticeil Chess',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'anticeil-chess',
        appName: 'Anticeil Chess',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Membuka papan permainan **Anticeil Chess** sekarang.',
      toolCalls,
    };
  }

  if (
    prompt.includes('share screen') ||
    prompt.includes('berbagi layar') ||
    prompt.includes('bagi layar')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'share-screen',
          appName: 'Share Screen',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'share-screen',
        appName: 'Share Screen',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Menyiapkan modul **Share Screen** untuk berbagi layar.',
      toolCalls,
    };
  }

  if (
    prompt.includes('anticeil flow') ||
    prompt.includes('anticeil platform') ||
    prompt.includes('platform') ||
    prompt.includes('flow') ||
    prompt.includes('otomasi') ||
    prompt.includes('dashboard')
  ) {
    toolCalls.push({
      id: `call_${Date.now()}_app`,
      type: 'function',
      function: {
        name: 'launch_application',
        arguments: JSON.stringify({
          appId: 'anticeil-flow',
          appName: 'Anticeil Flow',
          mode: 'standalone',
        }),
      },
      parsedArgs: {
        appId: 'anticeil-flow',
        appName: 'Anticeil Flow',
        mode: 'standalone',
      },
      status: 'pending',
    });
    return {
      replyText: 'Siap! Membuka **Anticeil Flow** dengan autentikasi SSO dalam mode standalone.',
      toolCalls,
    };
  }

  return null;
}
