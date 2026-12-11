import { Mic, MicOff, Users, Shield } from 'lucide-react';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { cn } from '@/shared/utils/index';
import { useTranslation } from '@/core/i18n/index';
import { LocalVideoView, RemoteVideoView, ScreenVideoView } from '@/features/voice/presentation/components/video-views';
import type { StageParticipant } from '@/features/voice/presentation/components/stage/stage-types';

export interface StageLiveViewProps {
  isAnyoneScreenSharing: boolean;
  activeScreenStream: MediaStream | null;
  speakers: StageParticipant[];
  audience: StageParticipant[];
  showOwnCamera: boolean;
  isColonyAdminOrOwner: boolean;
  userRole: 'moderator' | 'speaker' | 'audience';
  currentUserId?: string;
  onPromoteAudienceMember: (targetUserId: string, targetName: string) => void;
}

export function StageLiveView({
  isAnyoneScreenSharing,
  activeScreenStream,
  speakers,
  audience,
  showOwnCamera,
  isColonyAdminOrOwner,
  userRole,
  currentUserId,
  onPromoteAudienceMember,
}: StageLiveViewProps) {
  const { t } = useTranslation();
  return (
    <div className="w-full max-w-4xl mx-auto flex-1 flex flex-col justify-start space-y-6 animate-in fade-in-50 duration-200">
      {isAnyoneScreenSharing && activeScreenStream && (
        <div className="w-full aspect-video max-h-[380px] rounded-2xl overflow-hidden bg-card border border-border shadow-2xl relative mb-4">
          <ScreenVideoView stream={activeScreenStream} className="w-full h-full" />
        </div>
      )}

      <div className="space-y-3.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Mic className="w-3.5 h-3.5 text-primary" />
          <span>{t('Speakers — {{count}}', { count: speakers.length })}</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 sm:gap-4">
          {speakers.map((speaker) => (
            <div
              key={speaker.id}
              className={cn(
                'aspect-[4/3] rounded-2xl bg-card hover:bg-muted/30 border transition-all p-4 flex flex-col items-center justify-center relative shadow-xs group overflow-hidden',
                speaker.isCameraOn && speaker.isSpeaking
                  ? 'border-success ring-2 ring-success/20 shadow-success/20'
                  : 'border-border',
              )}
            >
              {speaker.isCameraOn && speaker.stream && (!speaker.isLocal || showOwnCamera) ? (
                <div className="absolute inset-0 rounded-2xl overflow-hidden">
                  {speaker.isLocal ? (
                    <LocalVideoView stream={speaker.stream} />
                  ) : (
                    <RemoteVideoView stream={speaker.stream} isMuted={speaker.isMuted} />
                  )}
                </div>
              ) : (
                <div className="relative">
                  <CommunityAvatar
                    name={speaker.name}
                    imageUrl={speaker.avatar}
                    size={64}
                    className={cn(
                      'shrink-0 rounded-full transition-all aspect-square',
                      speaker.isSpeaking
                        ? 'ring-2 ring-success ring-offset-2 ring-offset-card shadow-xs'
                        : 'ring-1 ring-border/40',
                    )}
                  />
                </div>
              )}

              <div className="absolute bottom-3 left-3 flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-background/80 backdrop-blur-sm border border-border/40 text-xs font-semibold text-foreground max-w-[80%] truncate z-10">
                <DisplayNameText name={speaker.name} userId={speaker.id} className="truncate" />
                {speaker.isMuted && <MicOff className="w-3 h-3 text-destructive shrink-0" />}
              </div>

              {speaker.isModerator && (
                <div
                  className="absolute top-3 right-3 w-6 h-6 rounded-full bg-background/80 border border-border/40 text-primary flex items-center justify-center shadow z-10"
                  title={t('Stage Moderator')}
                >
                  <Shield className="w-3.5 h-3.5 text-primary" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-3.5">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          <Users className="w-3.5 h-3.5 text-primary" />
          <span>{t('Audience — {{count}}', { count: audience.length })}</span>
        </div>

        {audience.length > 0 ? (
          <div className="flex flex-wrap gap-4 items-center">
            {audience.map((member) => {
              const canPromote = isColonyAdminOrOwner || userRole === 'moderator';
              return (
                <div
                  key={member.id}
                  onClick={() => {
                    if (canPromote && member.id !== currentUserId) {
                      onPromoteAudienceMember(member.id, member.name);
                    }
                  }}
                  title={canPromote && member.id !== currentUserId ? t('Klik untuk jadikan pembicara') : member.name}
                  className={cn(
                    'flex flex-col items-center space-y-1.5 group',
                    canPromote && member.id !== currentUserId ? 'cursor-pointer' : 'cursor-default',
                  )}
                >
                  <div className="relative">
                    <CommunityAvatar
                      name={member.name}
                      imageUrl={member.avatar}
                      size={44}
                    />
                    {member.isHandRaised && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-warning-solid text-warning-foreground flex items-center justify-center shadow text-xs">
                        ✋
                      </div>
                    )}
                  </div>
                  <DisplayNameText name={member.name} userId={member.id} className="text-xs text-muted-foreground group-hover:text-foreground transition-colors truncate max-w-[70px]" />
                  {canPromote && member.isHandRaised && member.id !== currentUserId && (
                    <span className="text-xss font-bold text-primary">
                      {t('Jadikan Pembicara')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 py-3 px-4 rounded-xl bg-card border border-border text-xs text-muted-foreground">
            <Users className="w-4 h-4 text-muted-foreground/60 shrink-0" />
            <span>{t('Belum ada audiens yang bergabung di panggung ini.')}</span>
          </div>
        )}
      </div>
    </div>
  );
}
