import { Calendar, Mail } from 'lucide-react';
import { ProfileSectionBox } from '@/features/profile/presentation/components/profile-card';
import { ColonyAvatar } from '@/features/colonies/components/colony-icon';;
import { useTranslation } from '@/core/i18n/index';
import { cn, sanitizeHref } from '@/shared/utils/index';
import type { UserProfileDialogModel } from '@/features/profile/presentation/components/use-user-profile-dialog';

interface UserProfileDetailsSectionsProps {
  model: UserProfileDialogModel;
  onClose: () => void;
  onSelectColony?: (colonyId: string) => void;
}

export function UserProfileDetailsSections({ model, onClose, onSelectColony }: UserProfileDetailsSectionsProps) {
  const { t } = useTranslation();
  const {
    profileData,
    bio,
    peerEmail,
    memberSinceFormatted,
    isSelfMode,
    actualColonies,
    mutualHubs,
    userNote,
    handleSaveNote,
  } = model;
  return (
    <>
          <ProfileSectionBox title={t('Tentang Saya')}>
            {profileData?.restrictedByPrivacy ? (
              <p className="text-xs text-muted-foreground/75 italic">
                {t('Detail profil dibatasi oleh pengaturan privasi pengguna ini.')}
              </p>
            ) : bio ? (
              <p className="text-xs text-foreground/90 leading-relaxed whitespace-pre-wrap break-words">
                {bio}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground/65 italic">
                {t('Belum ada bio yang ditulis.')}
              </p>
            )}
            {peerEmail && !profileData?.hideEmail && !profileData?.restrictedByPrivacy && (
              <div className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
                <Mail className="w-3.5 h-3.5 text-muted-foreground/70 shrink-0" />
                <span className="truncate">{peerEmail}</span>
              </div>
            )}
          </ProfileSectionBox>

          {!isSelfMode && profileData?.currentActivity && (
            <ProfileSectionBox title={t('Aktivitas Saat Ini')}>
              <div className="flex items-center gap-2.5 text-xs">
                <span className="text-base shrink-0">{profileData.currentActivity.icon || '🎮'}</span>
                <div className="min-w-0">
                  <div className="font-semibold text-foreground truncate">
                    {profileData.currentActivity.title}
                  </div>
                  {profileData.currentActivity.subtitle && (
                    <div className="text-2xs text-muted-foreground truncate">
                      {profileData.currentActivity.subtitle}
                    </div>
                  )}
                </div>
              </div>
            </ProfileSectionBox>
          )}

          {!isSelfMode && Array.isArray(profileData?.connections) && profileData.connections.length > 0 && (
            <ProfileSectionBox title={t('Akun Terhubung')}>
              <div className="flex flex-wrap gap-1.5">
                {profileData.connections.map((conn, idx) => (
                  <a
                    key={conn.id || `${conn.platformId}-${idx}`}
                    href={sanitizeHref(conn.profileUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-card/70 border border-border/50 text-2xs font-medium text-foreground hover:bg-accent transition-colors"
                  >
                    <span className="uppercase text-xss font-bold text-primary">
                      {conn.platformName || conn.platformId}
                    </span>
                    <span className="truncate max-w-[140px]">
                      {conn.displayName || conn.accountName}
                    </span>
                  </a>
                ))}
              </div>
            </ProfileSectionBox>
          )}

          <ProfileSectionBox title={t('Anggota Sejak')}>
            <div className="flex items-center gap-2 text-xs text-foreground/90">
              <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>{memberSinceFormatted}</span>
            </div>
          </ProfileSectionBox>

          {isSelfMode ? (
            actualColonies.length > 0 && (
              <ProfileSectionBox title={`${t('Colony Anda')} (${actualColonies.length})`}>
                <div className="flex flex-wrap gap-1.5">
                  {actualColonies.slice(0, 6).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        if (onSelectColony) {
                          onSelectColony(c.id);
                          onClose();
                        }
                      }}
                      className={cn(
                        'flex items-center gap-1.5 px-2 py-1 rounded-md bg-card/60 border border-border/40 text-2xs text-foreground font-medium truncate max-w-[150px]',
                        onSelectColony && 'hover:bg-accent cursor-pointer transition-colors',
                      )}
                      title={c.name}
                    >
                      <ColonyAvatar hub={c} size="xs" />
                      <span className="truncate">{c.name}</span>
                    </button>
                  ))}
                  {actualColonies.length > 6 && (
                    <span className="text-2xs text-muted-foreground self-center px-1">
                      +{actualColonies.length - 6} {t('lainnya')}
                    </span>
                  )}
                </div>
              </ProfileSectionBox>
            )
          ) : (
            <>
              <ProfileSectionBox
                title={t('Colony Bersama')}
                right={<span>{mutualHubs.length}</span>}
              >
                {mutualHubs.length === 0 ? (
                  <div className="py-1.5 text-center text-xs text-muted-foreground/65">
                    {t('Belum ada colony bersama')}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {mutualHubs.map((hub) => (
                      <button
                        key={hub.id}
                        type="button"
                        onClick={() => {
                          onSelectColony?.(hub.id);
                          onClose();
                        }}
                        className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-left hover:bg-accent/70 transition-colors cursor-pointer"
                      >
                        <ColonyAvatar hub={hub} size="sm" />
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-foreground truncate">
                            {hub.name}
                          </div>
                          <div className="text-xss text-muted-foreground">
                            {hub.membersCount || 1} {t('anggota')}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </ProfileSectionBox>

              <ProfileSectionBox title={t('Catatan Pribadi')}>
                <textarea
                  value={userNote}
                  onChange={(e) => handleSaveNote(e.target.value)}
                  placeholder={t('Klik untuk menambahkan catatan pribadi...')}
                  rows={2}
                  className="w-full resize-none bg-background/50 border border-border/40 rounded-lg p-2 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-hidden focus:border-primary transition-colors"
                />
                <p className="text-xss text-muted-foreground/65">
                  {t('Hanya Anda yang dapat melihat catatan ini.')}
                </p>
              </ProfileSectionBox>
            </>
          )}
    </>
  );
}
