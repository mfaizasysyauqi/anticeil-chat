import { useState, useEffect } from 'react';
import {
  gamesAppsApi,
  type AuthorizedAppDetail,
  type UserConnectionItem,
} from '@/shared/api/user-settings/games-apps-api';
import { ConnectedAppsConnections } from '@/shared/ui/user-settings/tabs/games-apps/connected-apps-connections.tsx';
import { ConnectedAppsAuthorized } from '@/shared/ui/user-settings/tabs/games-apps/connected-apps-authorized.tsx';

export type { AuthorizedAppDetail };

export interface ConnectedAppsSubtabProps {
  currentUserName?: string;
}

export function ConnectedAppsSubtab({
  currentUserName: _currentUserName,
}: ConnectedAppsSubtabProps) {
  const [userConnections, setUserConnections] = useState<UserConnectionItem[]>([]);
  const [authorizedApps, setAuthorizedApps] = useState<AuthorizedAppDetail[]>([]);

  useEffect(() => {
    gamesAppsApi.getUserConnections().then(setUserConnections);
    gamesAppsApi.getAuthorizedApps().then(setAuthorizedApps);
  }, []);

  const [isConnecting, setIsConnecting] = useState(false);

  return (
    <div className="space-y-8 divide-y divide-border/50">
      <ConnectedAppsConnections
        userConnections={userConnections}
        setUserConnections={setUserConnections}
        isConnecting={isConnecting}
        setIsConnecting={setIsConnecting}
      />

      <ConnectedAppsAuthorized
        authorizedApps={authorizedApps}
        setAuthorizedApps={setAuthorizedApps}
      />
    </div>
  );
}
