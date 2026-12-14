import { AudioLines, LayoutGrid, MessageSquare, NotebookPen, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import type { AiSession, AtlasProject } from '@/shared/contracts/atlas-agent/index';
import type { MeetingNote } from '@/features/notetaker/domain/entities/meeting-note';
import type { VoiceProfileDto } from '@/shared/api/copilot/copilot-api';
import { SessionItem } from '@/shared/ui/atlas/atlas-agent-sidebar-items';

export type AtlasHistoryFilter = 'all' | 'chat' | 'notetaker' | 'voice';

type UnifiedHistoryEntry =
  | { kind: 'chat'; sortAt: number; session: AiSession }
  | { kind: 'notetaker'; sortAt: number; meeting: MeetingNote }
  | { kind: 'voice'; sortAt: number; voice: VoiceProfileDto };

interface AtlasAgentSidebarSessionSectionProps {
  pinnedSessions: AiSession[];
  regularSessions: AiSession[];
  meetings: MeetingNote[];
  voices: VoiceProfileDto[];
  historyFilter: AtlasHistoryFilter;
  onChangeHistoryFilter: (filter: AtlasHistoryFilter) => void;
  activeSessionId: string | null;
  orderedProjects: AtlasProject[];
  sessionProjectMap: Record<string, string>;
  onSelectSession: (id: string) => void;
  onSelectMeeting: (id: string) => void;
  onDeleteMeeting: (id: string) => void;
  onSelectVoice: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onAssignSessionProject: (sessionId: string, projectId: string | null) => void;
  onCreateNew: () => void;
  onCreateNewNote: () => void;
  onCreateNewVoice: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

const FILTER_OPTIONS: ReadonlyArray<{
  id: AtlasHistoryFilter;
  label: string;
  icon: typeof MessageSquare;
}> = [
  { id: 'all', label: 'Semua', icon: LayoutGrid },
  { id: 'chat', label: 'Obrolan', icon: MessageSquare },
  { id: 'notetaker', label: 'Catatan', icon: NotebookPen },
  { id: 'voice', label: 'Suara', icon: AudioLines },
];

export function AtlasAgentSidebarSessionSection({
  pinnedSessions,
  regularSessions,
  meetings,
  voices,
  historyFilter,
  onChangeHistoryFilter,
  activeSessionId,
  orderedProjects,
  sessionProjectMap,
  onSelectSession,
  onSelectMeeting,
  onDeleteMeeting,
  onSelectVoice,
  onRenameSession,
  onDeleteSession,
  onTogglePinSession,
  onAssignSessionProject,
  onCreateNew,
  onCreateNewNote,
  onCreateNewVoice,
  t,
}: AtlasAgentSidebarSessionSectionProps) {
  const showPinned = (historyFilter === 'all' || historyFilter === 'chat') && pinnedSessions.length > 0;

  const entries: UnifiedHistoryEntry[] = [];
  if (historyFilter === 'all' || historyFilter === 'chat') {
    for (const session of regularSessions) {
      const ts = Date.parse(session.updatedAt || session.createdAt || '') || 0;
      entries.push({ kind: 'chat', sortAt: ts, session });
    }
  }
  if (historyFilter === 'all' || historyFilter === 'notetaker') {
    for (const meeting of meetings) {
      const ts = Date.parse(meeting.updatedAt || meeting.createdAt || '') || 0;
      entries.push({ kind: 'notetaker', sortAt: ts, meeting });
    }
  }
  if (historyFilter === 'all' || historyFilter === 'voice') {
    for (const voice of voices) {
      const ts = Date.parse(voice.createdAt || '') || 0;
      entries.push({ kind: 'voice', sortAt: ts, voice });
    }
  }
  entries.sort((a, b) => b.sortAt - a.sortAt);

  const emptyAction =
    historyFilter === 'notetaker'
      ? { label: t('Catatan Baru'), onClick: onCreateNewNote }
      : historyFilter === 'voice'
        ? { label: t('Suara Baru'), onClick: onCreateNewVoice }
        : { label: t('Buat Obrolan'), onClick: onCreateNew };

  return (
    <>
      {showPinned && (
        <div className="mb-2">
          <span className="px-2 text-xss font-bold text-muted-foreground label-caps">
            {t('Disematkan')}
          </span>
          <div className="space-y-0.5 mt-1">
            {pinnedSessions.map((session) => (
              <SessionItem
                key={session.id}
                session={session}
                isActive={session.id === activeSessionId}
                projects={orderedProjects}
                assignedProjectId={session.projectId || sessionProjectMap[session.id] || null}
                onSelect={() => onSelectSession(session.id)}
                onRename={(newTitle) => onRenameSession(session.id, newTitle)}
                onDelete={() => onDeleteSession(session.id)}
                onTogglePin={() => onTogglePinSession(session.id)}
                onAssignProject={(projId) => onAssignSessionProject(session.id, projId)}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="px-2 flex items-center justify-between gap-1 mb-1.5">
          <span className="text-xss font-bold text-muted-foreground label-caps truncate">
            {t('Riwayat ({{count}})', { count: entries.length })}
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {FILTER_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = historyFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeHistoryFilter(opt.id)}
                  title={t(opt.label)}
                  aria-label={t(opt.label)}
                  aria-pressed={active}
                  className={cn(
                    'size-6 inline-flex items-center justify-center rounded-md transition-colors cursor-pointer border',
                    active
                      ? 'bg-primary/15 text-primary border-primary/35'
                      : 'bg-muted/40 text-muted-foreground border-transparent hover:text-foreground hover:bg-muted/70',
                  )}
                >
                  <Icon className="size-3.5 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>

        {entries.length === 0 && !showPinned ? (
          <div className="py-6 px-3 flex flex-col items-center text-center animate-in fade-in duration-200">
            <div className="relative w-28 h-36 flex items-center justify-center mb-2 group">
              <img
                src="/atlas-standing.png"
                alt={t('Atlas Mascot')}
                className="size-full object-contain filter drop-shadow-[0_8px_16px_rgba(37,99,235,0.25)] transition-transform duration-300 group-hover:scale-105"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/atlas-mascot.png';
                }}
              />
            </div>
            <p className="text-xs font-semibold text-foreground mb-1">
              {t('Belum Ada Riwayat')}
            </p>
            <p className="text-2xs text-muted-foreground mb-3 max-w-[180px] leading-relaxed">
              {t('Belum ada riwayat perintah AI.')}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={emptyAction.onClick}
              className="text-xs h-7 gap-1 cursor-pointer"
            >
              <Plus className="size-3" /> {emptyAction.label}
            </Button>
          </div>
        ) : (
          <div className="space-y-0.5 mt-1">
            {entries.map((entry) => {
              if (entry.kind === 'chat') {
                const session = entry.session;
                return (
                  <SessionItem
                    key={`chat:${session.id}`}
                    session={session}
                    isActive={session.id === activeSessionId}
                    projects={orderedProjects}
                    assignedProjectId={session.projectId || sessionProjectMap[session.id] || null}
                    onSelect={() => onSelectSession(session.id)}
                    onRename={(newTitle) => onRenameSession(session.id, newTitle)}
                    onDelete={() => onDeleteSession(session.id)}
                    onTogglePin={() => onTogglePinSession(session.id)}
                    onAssignProject={(projId) => onAssignSessionProject(session.id, projId)}
                  />
                );
              }
              if (entry.kind === 'notetaker') {
                const meeting = entry.meeting;
                return (
                  <div
                    key={`note:${meeting.id}`}
                    onClick={() => onSelectMeeting(meeting.id)}
                    className="group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition-all text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50"
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <NotebookPen className="size-3.5 shrink-0 text-primary/80" />
                      <span className="truncate leading-tight">{meeting.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteMeeting(meeting.id);
                      }}
                      className="p-1 rounded hover:bg-accent text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shrink-0 ml-1"
                      title={t('Hapus catatan')}
                      aria-label={t('Hapus catatan')}
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                );
              }
              const voice = entry.voice;
              return (
                <div
                  key={`voice:${voice.id}`}
                  onClick={() => onSelectVoice(voice.id)}
                  className="group flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer transition-all text-muted-foreground hover:text-foreground hover:bg-sidebar-accent/50"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <AudioLines className="size-3.5 shrink-0 text-info-text" />
                    <span className="truncate leading-tight">{voice.name}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
