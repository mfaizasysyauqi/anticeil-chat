import type { ElementType } from 'react';
import { AudioLines, Brain, CalendarClock, KeyRound, NotebookPen, Plug, Sparkles, Zap } from 'lucide-react';
import type { AtlasAddonsSection } from '@/shared/utils/atlas/atlas-addons-route';

export interface AtlasAddonSectionMeta {
  id: AtlasAddonsSection;
  label: string;
  description: string;
  icon: ElementType;
  fillsHeight: boolean;
  showInMenu?: boolean;
}

export const ATLAS_ADDON_SECTIONS: readonly AtlasAddonSectionMeta[] = [
  {
    id: 'skills',
    label: 'Skills Atlas',
    description: 'Semua yang bisa dilakukan Atlas Agent beserta tool yang dipakainya.',
    icon: Sparkles,
    fillsHeight: false,
  },
  {
    id: 'ai-credits',
    label: 'Kredit AI & Saldo Dew',
    description: 'Sisa kredit harian, saldo Dew, dan paket Anda.',
    icon: Zap,
    fillsHeight: false,
  },
  {
    id: 'memory',
    label: 'Memori Atlas',
    description: 'Fakta yang diingat Atlas tentang Anda, dengan kendali penuh.',
    icon: Brain,
    fillsHeight: false,
  },
  {
    id: 'schedule',
    label: 'Jadwal Atlas',
    description: 'Jalankan perintah Atlas otomatis sesuai jadwal.',
    icon: CalendarClock,
    fillsHeight: false,
  },
  {
    id: 'connectors',
    label: 'Connect Apps',
    description: 'Hubungkan aplikasi eksternal agar Atlas dapat membantu pekerjaan Anda.',
    icon: Plug,
    fillsHeight: false,
  },
  {
    id: 'byok',
    label: 'API Key Sendiri (BYOK)',
    description: 'Gunakan API key milik Anda untuk model AI Atlas.',
    icon: KeyRound,
    fillsHeight: false,
  },
  {
    id: 'notetaker',
    label: 'Atlas Notetaker',
    description: 'Catatan meeting, transkrip, dan ringkasan Atlas.',
    icon: NotebookPen,
    fillsHeight: true,
    showInMenu: false,
  },
  {
    id: 'voice',
    label: 'Suara Atlas',
    description: 'Pilih dan atur suara yang dipakai Atlas.',
    icon: AudioLines,
    fillsHeight: false,
    showInMenu: false,
  },
];

export const ATLAS_ADDONS_HEADER_CLASS =
  'h-12 shrink-0 border-b border-sidebar-border flex items-center gap-2 px-3 sm:px-4 bg-background';

export const ATLAS_ADDONS_CONTENT_CLASS =
  'flex-1 min-h-0 mx-auto w-full max-w-3xl overflow-y-auto custom-scrollbar px-4 py-6 sm:px-6';

export const ATLAS_ADDONS_FILL_CLASS = 'flex-1 min-h-0 flex flex-col overflow-hidden';
