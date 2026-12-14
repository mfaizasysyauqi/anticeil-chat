import type {
  FolderPlan,
  FolderPlanItem,
  FolderPlanUndo,
  OrganizeFolderInput,
} from '@/shared/contracts/atlas-agent/index';
import type { ChatList, ChatPrefs } from '@/shared/hooks/chat-prefs-api';
import { folderPlanUtils } from '@/shared/utils/folders/folder-plan';

export function useFolderOrganizer({
  prefs,
  createList,
  toggleListItem,
  updateList,
  deleteList,
}: {
  prefs: ChatPrefs;
  createList: (name: string, itemIds: string[]) => Promise<ChatList | null>;
  toggleListItem: (listId: string, itemId: string) => Promise<void>;
  updateList: (
    listId: string,
    updates: { name?: string; itemIds?: string[] },
  ) => Promise<void>;
  deleteList: (listId: string) => Promise<void>;
}): FolderOrganizer {
  const resolvePlan = (folders: OrganizeFolderInput[], candidates: FolderPlanItem[]) =>
    folderPlanUtils.resolveFolderPlan({ folders, candidates, lists: prefs.lists });

  const applyPlan = async (plan: FolderPlan): Promise<FolderPlanUndo> => {
    const createdListIds: string[] = [];
    const updatedLists: NonNullable<FolderPlanUndo['updatedLists']> = [];

    for (const folder of plan.folders) {
      if (folder.isNew) {
        const created = await createList(
          folder.name,
          folder.nextItemIds || folder.items.map((item) => item.id),
        );
        if (created?.id) createdListIds.push(created.id);
        continue;
      }
      if (!folder.listId) continue;

      if (!folder.nextItemIds) {
        for (const itemId of folder.addItemIds) {
          await toggleListItem(folder.listId, itemId);
        }
        continue;
      }

      await updateList(folder.listId, { itemIds: folder.nextItemIds });
      if (folder.previousItemIds) {
        updatedLists.push({
          listId: folder.listId,
          itemIds: folder.previousItemIds,
        });
      }
    }

    return { createdListIds, updatedLists };
  };

  const undoPlan = async (undo: FolderPlanUndo): Promise<number> => {
    let failed = 0;
    for (const entry of [...(undo.updatedLists || [])].reverse()) {
      try {
        await updateList(entry.listId, { itemIds: entry.itemIds });
      } catch {
        failed += 1;
      }
    }
    for (const entry of [...(undo.addedItems || [])].reverse()) {
      try {
        await toggleListItem(entry.listId, entry.itemId);
      } catch {
        failed += 1;
      }
    }
    for (const listId of [...undo.createdListIds].reverse()) {
      try {
        await deleteList(listId);
      } catch {
        failed += 1;
      }
    }
    return failed;
  };

  return { lists: prefs.lists, resolvePlan, applyPlan, undoPlan };
}

export interface FolderOrganizer {
  lists: ChatList[];
  resolvePlan: (folders: OrganizeFolderInput[], candidates: FolderPlanItem[]) => FolderPlan;
  applyPlan: (plan: FolderPlan) => Promise<FolderPlanUndo>;
  undoPlan: (undo: FolderPlanUndo) => Promise<number>;
}
