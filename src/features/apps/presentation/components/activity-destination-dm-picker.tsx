import { Search, Check } from 'lucide-react';
import { Input } from '@/shared/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { useTranslation } from '@/core/i18n/index';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { cn, formatUsername } from '@/shared/utils/index';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

export interface ActivityDestinationDmPickerProps {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
  filteredMembers: ColonyMember[];
  selectedMember: ColonyMember | null;
  selectedDMId: string;
  setSelectedMember: (member: ColonyMember) => void;
  setSelectedDMId: (id: string) => void;
}

export function ActivityDestinationDmPicker({
  searchQuery,
  setSearchQuery,
  filteredMembers,
  selectedMember,
  selectedDMId,
  setSelectedMember,
  setSelectedDMId,
}: ActivityDestinationDmPickerProps) {
  const { t } = useTranslation();
  return (
    <div className="space-y-2.5">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t('Cari teman atau percakapan langsung...')}
          className="h-8 pl-8 text-xs bg-muted/40"
        />
      </div>

      <div className="space-y-1 max-h-48 overflow-y-auto custom-scrollbar">
        {filteredMembers.length > 0 ? (
          filteredMembers.map((member) => {
            const isSelected = selectedMember?.id === member.id || selectedDMId === `dm-${member.id}`;
            return (
              <div
                key={member.id}
                onClick={() => {
                  setSelectedMember(member);
                  setSelectedDMId(`dm-${member.id}`);
                }}
                className={cn(
                  'flex items-center justify-between p-2 rounded-lg border cursor-pointer transition-all select-none',
                  isSelected
                    ? 'bg-primary/10 border-primary text-foreground ring-1 ring-primary/40'
                    : 'bg-muted/20 border-border/40 hover:bg-muted/60 text-muted-foreground'
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar className="w-7 h-7 shrink-0">
                    <AvatarImage src={member.avatar || undefined} />
                    <AvatarFallback className="text-xss font-bold bg-secondary text-secondary-foreground">
                      {(member.name || 'U').slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="truncate">
                    <DisplayNameText name={member.name} userId={member.id} className="text-xs font-semibold text-foreground block truncate" />
                    <span className="text-xss text-muted-foreground block truncate">
                      {member.username ? formatUsername(member.username) : member.email || t('Teman Anticeil')}
                    </span>
                  </div>
                </div>
                {isSelected && <Check className="w-4 h-4 text-primary shrink-0" />}
              </div>
            );
          })
        ) : (
          <div className="p-4 text-center text-xs text-muted-foreground italic">
            {t('Tidak ada teman yang cocok dengan pencarian.')}
          </div>
        )}
      </div>
    </div>
  );
}
