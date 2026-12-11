import { Search, Check } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/shared/ui/dialog';
import { CommunityAvatar } from '@/features/chat/presentation/components/chat-avatar';
import { DisplayNameText } from '@/features/profile/presentation/components/display-name-text';
import { cn } from '@/shared/utils/index';
import type { ColonyMember } from '@/features/chat/domain/entities/chat-types';

interface GroupDmAddMemberDialogProps {
  isAddOpen: boolean;
  setIsAddOpen: (open: boolean) => void;
  addSearchQuery: string;
  setAddSearchQuery: (query: string) => void;
  selectedFriendId: string | null;
  setSelectedFriendId: (id: string | null) => void;
  availableToAdd: ColonyMember[];
  handleExecuteAdd: () => void;
  t: (key: string) => string;
}

export function GroupDmAddMemberDialog({
  isAddOpen,
  setIsAddOpen,
  addSearchQuery,
  setAddSearchQuery,
  selectedFriendId,
  setSelectedFriendId,
  availableToAdd,
  handleExecuteAdd,
  t,
}: GroupDmAddMemberDialogProps) {
  return (
    <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
      <DialogContent size="md" className="p-0 gap-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="text-sm font-bold text-foreground">
            {t('Tambah Teman ke Grup')}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground mt-0.5">
            {t('Pilih teman yang ingin Anda undang ke dalam obrolan grup ini.')}
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 py-2.5 border-b border-border/50">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <Input
              type="text"
              value={addSearchQuery}
              onChange={(e) => setAddSearchQuery(e.target.value)}
              placeholder={t('Cari teman...')}
              className="h-8 pl-8 text-xs bg-muted/40"
              autoFocus
            />
          </div>
        </div>

        <div className="max-h-[220px] overflow-y-auto px-2 py-1 custom-scrollbar divide-y divide-border/20">
          {availableToAdd.length === 0 ? (
            <div className="py-6 text-center text-xs text-muted-foreground">
              {t('Semua teman Anda sudah berada di dalam grup ini.')}
            </div>
          ) : (
            availableToAdd.map((friend) => {
              const isSelected = selectedFriendId === friend.id;
              return (
                <div
                  key={friend.id}
                  onClick={() => setSelectedFriendId(friend.id)}
                  className={cn(
                    'flex items-center justify-between px-3 py-2 rounded-md transition-colors cursor-pointer',
                    isSelected ? 'bg-primary/10' : 'hover:bg-muted/60'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CommunityAvatar
                      name={friend.name}
                      imageUrl={friend.avatar}
                      size={28}
                      status={friend.status}
                      showStatus
                    />
                    <DisplayNameText
                      name={friend.name}
                      userId={friend.id}
                      className="text-xs font-semibold text-foreground truncate"
                    />
                  </div>
                  <div
                    className={cn(
                      'w-4 h-4 rounded-full border flex items-center justify-center transition-colors shrink-0 ml-2',
                      isSelected
                        ? 'bg-primary border-primary text-primary-foreground'
                        : 'border-muted-foreground/40'
                    )}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <DialogFooter className="px-5 py-3 border-t border-border flex items-center justify-end gap-2 bg-muted/10">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setIsAddOpen(false)}
            className="text-xs cursor-pointer"
          >
            {t('Batal')}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!selectedFriendId}
            onClick={handleExecuteAdd}
            className="text-xs font-bold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-2xs"
          >
            {t('Tambahkan')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
