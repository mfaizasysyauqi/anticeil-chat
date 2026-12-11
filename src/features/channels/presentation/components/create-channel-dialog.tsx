import React, { useState, useEffect } from 'react';
import {
  Podcast,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '@/shared/ui/dialog';
import { Button } from '@/shared/ui/button';
import { cn } from '@/shared/utils/index';
import { LAYOUT_DIALOG_SPACING } from '@/core/constants/layout';
import type { Colony, ColonyChannelType, CommunityCustomRole } from '@/features/chat/domain/entities/chat-types';
import type { ColonyCategory } from '@/features/channels/data/datasources/categories-api';
import { CreateChannelDetails } from '@/features/channels/presentation/components/create-channel-details';
import { CreateChannelStageModerators } from '@/features/channels/presentation/components/create-channel-stage-moderators';

export interface CreateChannelDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeColony: Colony | null;
  newChannelCategory: string;
  newChannelType: ColonyChannelType;
  setNewChannelType: (type: ColonyChannelType) => void;
  newChannelName: string;
  setNewChannelName: (name: string) => void;
  newChannelIsPrivate: boolean;
  setNewChannelIsPrivate: (isPrivate: boolean) => void;
  onCreateChannelSubmit: (e: React.FormEvent, stageModRoleIds?: string[]) => void;
  t: (key: string, params?: Record<string, any>) => string;
  categories?: ColonyCategory[];
  roles?: CommunityCustomRole[];
  targetCategoryId?: string;
  setTargetCategoryId?: (id: string) => void;
}

export function CreateChannelDialog({
  open,
  onOpenChange,
  activeColony,
  newChannelCategory,
  newChannelType,
  setNewChannelType,
  newChannelName,
  setNewChannelName,
  newChannelIsPrivate,
  setNewChannelIsPrivate,
  onCreateChannelSubmit,
  t,
  categories,
  roles = [],
  targetCategoryId,
  setTargetCategoryId,
}: CreateChannelDialogProps) {
  const [stageStep, setStageStep] = useState<1 | 2>(1);
  const [selectedModRoles, setSelectedModRoles] = useState<string[]>([]);
  const [modSearch, setModSearch] = useState('');

  useEffect(() => {
    if (!open) {
      setStageStep(1);
      setSelectedModRoles([]);
      setModSearch('');
    }
  }, [open]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newChannelType === 'stage' && stageStep === 1) {
      setStageStep(2);
      return;
    }
    onCreateChannelSubmit(e, newChannelType === 'stage' ? selectedModRoles : undefined);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md" className={cn(LAYOUT_DIALOG_SPACING.PANE_HORIZONTAL)}>
        <form onSubmit={handleFormSubmit} className="flex flex-col h-full min-h-0">
          {/* Header */}
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground tracking-tight">
              {stageStep === 2 ? t('Add Stage moderators') : t('Create Channel')}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
              {stageStep === 2 ? (
                <span className="flex items-center gap-1 text-foreground font-semibold">
                  <Podcast className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span>{newChannelName}</span>
                </span>
              ) : (
                <>
                  {t('in')} {newChannelCategory === 'CHANNELS' ? (activeColony?.name || t('Channels')) : t('Direct Messages')}
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          {/* Body */}
          {stageStep === 1 ? (
            <DialogBody className="space-y-3.5 py-2">
              <CreateChannelDetails
                newChannelCategory={newChannelCategory}
                newChannelType={newChannelType}
                setNewChannelType={setNewChannelType}
                newChannelName={newChannelName}
                setNewChannelName={setNewChannelName}
                newChannelIsPrivate={newChannelIsPrivate}
                setNewChannelIsPrivate={setNewChannelIsPrivate}
                categories={categories}
                targetCategoryId={targetCategoryId}
                setTargetCategoryId={setTargetCategoryId}
                t={t}
              />
            </DialogBody>
          ) : (
            <DialogBody className="space-y-4 py-2">
              <CreateChannelStageModerators
                roles={roles}
                modSearch={modSearch}
                setModSearch={setModSearch}
                selectedModRoles={selectedModRoles}
                setSelectedModRoles={setSelectedModRoles}
                t={t}
              />
            </DialogBody>
          )}

          {/* Footer */}
          <DialogFooter className="pt-3 mt-2 border-t border-border/40 flex items-center justify-end gap-2 shrink-0">
            {stageStep === 2 ? (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setStageStep(1)}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  {t('Back')}
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
                >
                  {selectedModRoles.length > 0 ? t('Create Channel') : t('Skip')}
                </Button>
              </>
            ) : (
              <>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => onOpenChange(false)}
                  className="h-9 px-4 text-xs font-semibold cursor-pointer"
                >
                  {t('Cancel')}
                </Button>
                <Button
                  type="submit"
                  variant="default"
                  size="sm"
                  disabled={!newChannelName.trim()}
                  className="h-9 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-primary-foreground cursor-pointer shadow-xs rounded-lg"
                >
                  {newChannelType === 'stage' ? t('Next') : t('Create Channel')}
                </Button>
              </>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
