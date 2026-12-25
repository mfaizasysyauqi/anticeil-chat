import {
  AppWindow,
  Code2,
  FileText,
  FolderTree,
  Github,
  MessageCircle,
  MessagesSquare,
  Plug,
  Rocket,
  Search,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from '@/core/i18n/index';
import { cn } from '@/shared/utils/index';
import { ATLAS_AGENT_TOOLS } from '@/shared/api/atlas-agent/atlas-agent-tools';
import type { AiToolName } from '@/shared/contracts/atlas-agent/index';

type AtlasSkillCategoryId = 'apps' | 'messaging' | 'productivity' | 'integration' | 'output';

type AtlasSkillBadgeKind = 'read' | 'write' | 'approval' | 'connection' | 'output' | 'navigate';

interface AtlasSkillEntry {
  id: string;
  toolName: string;
  category: AtlasSkillCategoryId;
  icon: LucideIcon;
  title: string;
  description: string;
  example?: string;
  badges: AtlasSkillBadgeKind[];
}

interface AtlasSkillCategory {
  id: AtlasSkillCategoryId;
  label: string;
  icon: LucideIcon;
}

const SKILL_META: Partial<Record<AiToolName, Omit<AtlasSkillEntry, 'id' | 'toolName'>>> = {
  launch_application: {
    category: 'apps',
    icon: AppWindow,
    title: 'Buka Aplikasi',
    description:
      'Membuka aplikasi Anticeil seperti Whiteboard, Watch Together, Chess, Share Screen, Interview Copilot, Flow, atau halaman Aplikasi.',
    example: 'buka chess',
    badges: ['navigate'],
  },
  send_direct_message: {
    category: 'messaging',
    icon: MessageCircle,
    title: 'Kirim DM',
    description: 'Mengirim atau membalas pesan langsung ke teman atas nama Anda.',
    example: 'kirim DM ke @faiz: halo',
    badges: ['write'],
  },
  send_colony_channel_message: {
    category: 'messaging',
    icon: MessagesSquare,
    title: 'Kirim Pesan ke Channel',
    description: 'Mengirim pesan ke channel teks tertentu di dalam Colony.',
    example: 'kirim "rapat jam 3" ke #general Colony Tech',
    badges: ['write'],
  },
  organize_folders: {
    category: 'productivity',
    icon: FolderTree,
    title: 'Rapikan Folder & List',
    description:
      'Mengusulkan pengelompokan teman, Group DM, dan Colony ke folder. Rencana hanya diterapkan setelah Anda setujui.',
    example: 'rapikan chat saya ke folder Prioritas, Kerja, Keluarga',
    badges: ['approval'],
  },
  search_meeting_notes: {
    category: 'productivity',
    icon: Search,
    title: 'Cari Catatan Meeting',
    description:
      'Mencari catatan meeting tersimpan berdasarkan judul, ringkasan, keputusan, action item, atau transkrip.',
    example: 'cari catatan meeting soal budget marketing',
    badges: ['read'],
  },
  get_meeting_note: {
    category: 'productivity',
    icon: FileText,
    title: 'Baca Catatan Meeting',
    description: 'Mengambil isi lengkap satu catatan meeting beserta transkrip opsional.',
    example: 'tampilkan transkrip meeting kemarin',
    badges: ['read'],
  },
  github_mcp_action: {
    category: 'integration',
    icon: Github,
    title: 'Aksi GitHub',
    description:
      'Menjalankan aksi GitHub: lihat repo, cari kode, baca file, lihat issue/PR, atau buat issue lewat akun yang terhubung.',
    example: 'buat issue "login error" di repo anticeil',
    badges: ['connection', 'write'],
  },
};

const ARTIFACT_SKILL: AtlasSkillEntry = {
  id: 'artifact',
  toolName: 'artifact',
  category: 'output',
  icon: Code2,
  title: 'Buat Artifact',
  description:
    'Menghasilkan aplikasi mini, halaman web, game, diagram, atau visualisasi interaktif dalam panel artifact.',
  example: 'buat kalkulator tip dalam artifact',
  badges: ['output'],
};

const SKILL_CATEGORIES: AtlasSkillCategory[] = [
  { id: 'apps', label: 'Aplikasi & Navigasi', icon: Rocket },
  { id: 'messaging', label: 'Pesan & Kolaborasi', icon: MessageCircle },
  { id: 'productivity', label: 'Produktivitas', icon: Wrench },
  { id: 'integration', label: 'Integrasi', icon: Plug },
  { id: 'output', label: 'Output', icon: Code2 },
];

const BADGE_KIND_LABEL: Record<AtlasSkillBadgeKind, string> = {
  read: 'Hanya baca',
  write: 'Mengubah data',
  approval: 'Butuh persetujuan',
  connection: 'Butuh koneksi',
  output: 'Output',
  navigate: 'Navigasi',
};

const BADGE_KIND_CLASS: Record<AtlasSkillBadgeKind, string> = {
  read: 'border-border bg-muted/60 text-muted-foreground',
  write: 'border-warning/30 bg-warning/10 text-warning-text',
  approval: 'border-info/30 bg-info/10 text-info-text',
  connection: 'border-primary/30 bg-primary/10 text-primary',
  output: 'border-success/30 bg-success/10 text-success-text',
  navigate: 'border-border bg-muted/60 text-muted-foreground',
};

const TOOL_SKILLS: AtlasSkillEntry[] = ATLAS_AGENT_TOOLS.map((tool) => {
  const name = tool.function.name as AiToolName;
  const meta = SKILL_META[name];

  return {
    id: name,
    toolName: name,
    category: meta?.category ?? 'productivity',
    icon: meta?.icon ?? Wrench,
    title: meta?.title ?? name,
    description: meta?.description ?? tool.function.description,
    example: meta?.example,
    badges: meta?.badges ?? [],
  };
});

const ATLAS_SKILLS: AtlasSkillEntry[] = [...TOOL_SKILLS, ARTIFACT_SKILL];

export function AtlasSkillsSection() {
  const { t } = useTranslation();

  return (
    <section className="space-y-5">
      <div className="space-y-1">
        <h2 className="text-sm font-semibold text-foreground">{t('Skills Atlas')}</h2>
        <p className="text-2xs text-muted-foreground">
          {t('Semua yang bisa dilakukan Atlas Agent beserta tool yang dipakainya.')}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xs font-semibold text-muted-foreground label-caps">
          {t('Kemampuan')}
        </h3>
        <span className="text-2xs text-muted-foreground">
          {t('{{count}} kemampuan', { count: ATLAS_SKILLS.length })}
        </span>
      </div>

      {SKILL_CATEGORIES.map((category) => {
        const skills = ATLAS_SKILLS.filter((skill) => skill.category === category.id);
        if (skills.length === 0) return null;

        const CategoryIcon = category.icon;

        return (
          <div key={category.id} className="space-y-2">
            <div className="flex items-center gap-1.5 text-2xs font-semibold text-muted-foreground label-caps">
              <CategoryIcon className="size-3.5" />
              {t(category.label)}
            </div>

            <div className="space-y-2">
              {skills.map((skill) => (
                <AtlasSkillCard key={skill.id} skill={skill} />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function AtlasSkillCard({ skill }: { skill: AtlasSkillEntry }) {
  const { t } = useTranslation();
  const SkillIcon = skill.icon;

  return (
    <div className="rounded-lg border border-border bg-card px-3.5 py-3 space-y-2">
      <div className="flex items-start gap-3">
        <div className="size-9 rounded-md border border-border bg-muted/40 flex items-center justify-center shrink-0">
          <SkillIcon className="size-4 text-foreground" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-foreground">{t(skill.title)}</span>
            <code className="rounded border border-border bg-muted/50 px-1.5 py-0.5 text-3xs font-mono text-muted-foreground">
              {skill.toolName}
            </code>
          </div>
          <p className="mt-0.5 text-2xs text-muted-foreground leading-relaxed">
            {t(skill.description)}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pl-12">
        {skill.badges.map((kind) => (
          <span
            key={kind}
            className={cn(
              'rounded-full border px-1.5 py-0.5 text-xss font-medium',
              BADGE_KIND_CLASS[kind],
            )}
          >
            {t(BADGE_KIND_LABEL[kind])}
          </span>
        ))}

        {skill.example && (
          <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/30 px-2 py-0.5 text-xss text-muted-foreground">
            <span className="font-mono">“{t(skill.example)}”</span>
          </span>
        )}
      </div>
    </div>
  );
}
