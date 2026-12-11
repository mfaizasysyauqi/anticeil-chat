import { Search, Shield } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Checkbox } from '@/shared/ui/checkbox';
import type { CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';

interface CreateChannelStageModeratorsProps {
  roles: CommunityCustomRole[];
  modSearch: string;
  setModSearch: (value: string) => void;
  selectedModRoles: string[];
  setSelectedModRoles: React.Dispatch<React.SetStateAction<string[]>>;
  t: (key: string, params?: Record<string, any>) => string;
}

export function CreateChannelStageModerators({
  roles,
  modSearch,
  setModSearch,
  selectedModRoles,
  setSelectedModRoles,
  t,
}: CreateChannelStageModeratorsProps) {
  const filteredRoles = roles.filter((r) =>
    r.name.toLowerCase().includes(modSearch.toLowerCase()),
  );

  return (
    <>
      <p className="text-xs text-muted-foreground leading-relaxed">
        {t(
          "Stage moderators are Speakers who can add and remove other Speakers. They can also start the Stage event. Stage moderators don't have to be mods of the colony.",
        )}
      </p>

      {/* Search Box */}
      <div className="space-y-1">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={modSearch}
            onChange={(e) => setModSearch(e.target.value)}
            placeholder={t('mis. Moderators, @wumpus')}
            className="pl-8.5 bg-muted/40 border-border text-xs h-9 rounded-lg"
          />
        </div>
        <span className="text-xss text-muted-foreground block">
          {t('Add individual members by starting with @, or type a role name')}
        </span>
      </div>

      {/* Roles List */}
      <div className="space-y-2 pt-1">
        <span className="text-2xs font-bold uppercase tracking-wider text-muted-foreground block">
          {t('Roles')}
        </span>
        <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
          {filteredRoles.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-border text-center text-2xs text-muted-foreground">
              {t('Belum ada peran tambahan di colony ini. Anda dapat melewati langkah ini.')}
            </div>
          ) : filteredRoles.map((role) => {
            const isChecked = selectedModRoles.includes(role.id);
            return (
              <div
                key={role.id}
                onClick={() => {
                  setSelectedModRoles((prev) =>
                    isChecked ? prev.filter((id) => id !== role.id) : [...prev, role.id],
                  );
                }}
                className="flex items-center justify-between p-2 rounded-xl border border-border/50 bg-muted/30 hover:bg-muted/60 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => {
                      setSelectedModRoles((prev) =>
                        isChecked ? prev.filter((id) => id !== role.id) : [...prev, role.id],
                      );
                    }}
                  />
                  <Shield className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="text-xs font-semibold text-foreground">
                    {role.name}
                  </span>
                </div>
                <span className="text-xss font-semibold text-muted-foreground px-2 py-0.5 rounded bg-muted">
                  {t('Role')}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
