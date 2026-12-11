import { Plus } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import type { AiSession, AtlasProject } from '@/features/atlas-agent/domain/entities/index';
import { SessionItem } from '@/features/atlas-agent/presentation/components/atlas-agent-sidebar-items';

interface AtlasAgentSidebarSessionSectionProps {
  pinnedSessions: AiSession[];
  regularSessions: AiSession[];
  activeSessionId: string | null;
  orderedProjects: AtlasProject[];
  sessionProjectMap: Record<string, string>;
  onSelectSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onDeleteSession: (id: string) => void;
  onTogglePinSession: (id: string) => void;
  onAssignSessionProject: (sessionId: string, projectId: string | null) => void;
  onCreateNew: () => void;
  t: (key: string, params?: Record<string, any>) => string;
}

export function AtlasAgentSidebarSessionSection({
  pinnedSessions,
  regularSessions,
  activeSessionId,
  orderedProjects,
  sessionProjectMap,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
  onTogglePinSession,
  onAssignSessionProject,
  onCreateNew,
  t,
}: AtlasAgentSidebarSessionSectionProps) {
  return (
    <>
      {pinnedSessions.length > 0 && (
        <div className="mb-2">
          <span className="px-2 text-xss font-bold text-muted-foreground uppercase tracking-wider">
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
        <span className="px-2 text-xss font-bold text-muted-foreground uppercase tracking-wider">
          {t('Riwayat Percakapan ({{count}})', { count: regularSessions.length })}
        </span>

        {regularSessions.length === 0 && pinnedSessions.length === 0 ? (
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
              onClick={onCreateNew}
              className="text-xs h-7 gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" /> {t('Buat Obrolan')}
            </Button>
          </div>
        ) : (
          <div className="space-y-0.5 mt-1">
            {regularSessions.map((session) => (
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
        )}
      </div>
    </>
  );
}
