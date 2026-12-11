import type { Dispatch, ReactNode, SetStateAction } from 'react';
import { Switch } from '@/shared/ui/switch';
import { useTranslation } from '@/core/i18n/index';
import type { PermissionsSettings } from '@/features/user-settings/data/datasources/user-settings-api';

interface FriendRequestsSectionProps {
  allowFriendRequestsFrom: PermissionsSettings['allowFriendRequestsFrom'];
  setAllowFriendRequestsFrom: Dispatch<SetStateAction<PermissionsSettings['allowFriendRequestsFrom']>>;
  isFriendReqLocked: boolean;
  showPersonalizedFriendRequests: boolean;
  setShowPersonalizedFriendRequests: (val: boolean) => void;
  persistPermissions: (partial: Partial<PermissionsSettings>) => void;
  renderGuardianLockBadge: (locked: boolean) => ReactNode;
}

export function FriendRequestsSection({
  allowFriendRequestsFrom,
  setAllowFriendRequestsFrom,
  isFriendReqLocked,
  showPersonalizedFriendRequests,
  setShowPersonalizedFriendRequests,
  persistPermissions,
  renderGuardianLockBadge,
}: FriendRequestsSectionProps) {
  const { t } = useTranslation();
  return (
      <div id="permissions-friend-requests" className="space-y-4 scroll-mt-4">
        <div>
          <h2 className="text-xl font-bold text-foreground">
            {t('Friend Request Permissions')}
          </h2>
          <p className="text-xs text-muted-foreground leading-relaxed mt-1">
            {t('Control who can send you friend requests and how they appear.')}
          </p>
        </div>

        <div className="space-y-3">
          <div className="text-2xs font-bold uppercase tracking-wider text-muted-foreground">
            {t('Allow Friend Requests from...')}
          </div>

          <div className="rounded-xl border border-border bg-card divide-y divide-border/60 overflow-hidden shadow-xs">
            {[
              {
                key: 'everyone' as const,
                label: t('Everyone'),
                desc: null,
              },
              {
                key: 'friendsOfFriends' as const,
                label: t('Friend of friends'),
                desc: null,
              },
              {
                key: 'serverMembers' as const,
                label: t('Colony members'),
                desc: t('Colony members can only send you friend requests from colonies where you also allow Direct Messages.'),
              },
            ].map((item) => {
              const lockedEveryone = item.key === 'everyone' && isFriendReqLocked;
              return (
              <div key={item.key} className="p-4 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground flex items-center gap-2 flex-wrap">
                    <span>{item.label}</span>
                    {renderGuardianLockBadge(lockedEveryone)}
                  </div>
                  {item.desc && (
                    <div className="text-2xs text-muted-foreground leading-relaxed">
                      {item.desc}
                    </div>
                  )}
                </div>
                <Switch
                  checked={lockedEveryone ? false : (allowFriendRequestsFrom as any)[item.key]}
                  disabled={lockedEveryone}
                  onCheckedChange={(val) => {
                    if (lockedEveryone) return;
                    setAllowFriendRequestsFrom((prev) => {
                      const updated = { ...prev, [item.key]: val };
                      persistPermissions({ allowFriendRequestsFrom: updated });
                      return updated;
                    });
                  }}
                />
              </div>
              );
            })}
          </div>
        </div>

        {/* Show personalized messages */}
        <div className="rounded-xl border border-border bg-card p-4 flex items-center justify-between gap-4 shadow-xs">
          <div className="space-y-0.5">
            <div className="text-xs font-semibold text-foreground">
              {t('Show personalized messages')}
            </div>
            <div className="text-2xs text-muted-foreground leading-relaxed">
              {t('Show personalized messages on incoming friend requests. If you accept, the message will still appear in your DMs.')}
            </div>
          </div>
          <Switch
            checked={showPersonalizedFriendRequests}
            onCheckedChange={(val) => {
              setShowPersonalizedFriendRequests(val);
              persistPermissions({ showPersonalizedFriendRequests: val });
            }}
          />
        </div>
      </div>
  );
}
