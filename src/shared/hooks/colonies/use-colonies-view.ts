import type { Colony } from '@/core/types';
import { useColoniesData } from '@/shared/hooks/colonies/use-colonies-data';
import { useColoniesFilters } from '@/shared/hooks/colonies/use-colonies-filters';
import { useColoniesActions } from '@/shared/hooks/colonies/use-colonies-actions';

export interface UseColoniesViewParams {
  colonies?: Colony[];
  servers?: Colony[];
  onSelectColony?: (colonyId: string) => void;
  onSelectServer?: (serverId: string) => void;
  onOpenCreateColony?: () => void;
  onOpenCreateServer?: () => void;
  currentUser?: any;
  requireAuth?: (action: () => void, title?: string, desc?: string) => void;
}

export function useColoniesView({
  colonies,
  servers,
  onSelectColony,
  onSelectServer,
  onOpenCreateColony,
  onOpenCreateServer,
  currentUser,
  requireAuth,
}: UseColoniesViewParams) {
  const data = useColoniesData({
    colonies,
    servers,
    onSelectColony,
    onSelectServer,
    onOpenCreateColony,
    onOpenCreateServer,
    currentUser,
  });

  const filters = useColoniesFilters({
    colonyList: data.colonyList,
    colonyInvitations: data.colonyInvitations,
    publicColonies: data.publicColonies,
    searchQuery: data.searchQuery,
    currentUser,
  });

  const actions = useColoniesActions({
    currentUser,
    requireAuth,
    t: data.t,
    handleSelectColony: data.handleSelectColony,
    setPublicColonies: data.setPublicColonies,
    colonyInvitations: data.colonyInvitations,
    setColonyInvitations: data.setColonyInvitations,
    inviteCodeInput: data.inviteCodeInput,
    setInviteCodeInput: data.setInviteCodeInput,
    setIsJoiningByCode: data.setIsJoiningByCode,
  });

  return {
    ...data,
    ...filters,
    ...actions,
  };
}

export type ColoniesViewModel = ReturnType<typeof useColoniesView>;
