import React, { useState } from 'react';
import { Backpack, CheckCircle2, AlertCircle } from 'lucide-react';
import dayjs from 'dayjs';
import confetti from 'canvas-confetti';
import { EmptyState } from '@/shared/ui/empty';
import { ScrollArea } from '@/shared/ui/scroll-area';
import { cn } from '@/shared/utils';
import { CHANNEL_HORIZONTAL_PADDING, CHANNEL_VERTICAL_PADDING, LAYOUT_PAGE_SPACING } from '@/core/constants/layout';
import type { AssignmentItem, AssignmentTab } from '@/shared/contracts/assignments/assignment';
import type { Colony } from '@/core/types';
import { useTranslation } from '@/core/i18n';
import { toast } from 'sonner';
import { AssignmentsToolbar } from '@/shared/ui/assignments/assignments-toolbar.tsx';
import { AssignmentCard } from '@/shared/ui/assignments/assignment-card.tsx';
import { AssignmentEditDialog } from '@/shared/ui/assignments/assignment-edit-dialog.tsx';

export interface AssignmentsViewProps {
  assignments: AssignmentItem[];
  colonies: Colony[];
  onOpenBoard?: (colonyId: string, channelId: string) => void;
  onToggleComplete?: (assignmentId: string, isCompleted: boolean) => void;
  onUpdateAssignment?: (assignmentId: string, updates: Partial<AssignmentItem>) => void;
  onDeleteAssignment?: (assignmentId: string) => void;
  onOpenSidebar: () => void;
  horizontalPadding?: string;
  verticalPadding?: string;
}

export function AssignmentsView({
  assignments,
  colonies,
  onOpenBoard,
  onToggleComplete,
  onUpdateAssignment,
  onDeleteAssignment,
  onOpenSidebar,
  horizontalPadding = CHANNEL_HORIZONTAL_PADDING,
  verticalPadding = CHANNEL_VERTICAL_PADDING,
}: AssignmentsViewProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AssignmentTab>('assigned_to_me');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedColonyFilter, setSelectedColonyFilter] = useState('all');

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<AssignmentItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium');
  const [editColumnId, setEditColumnId] = useState<'todo' | 'in_progress' | 'review' | 'done'>('todo');
  const [editDueDate, setEditDueDate] = useState('');

  const now = dayjs();

  const handleOpenEdit = (item: AssignmentItem) => {
    setEditingTask(item);
    setEditTitle(item.title);
    setEditDescription(item.description || '');
    setEditPriority(item.priority || 'medium');
    setEditColumnId((item.columnId as 'todo' | 'in_progress' | 'review' | 'done') || 'todo');
    setEditDueDate(item.dueDate ? dayjs(item.dueDate).format('YYYY-MM-DD') : '');
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;

    onUpdateAssignment?.(editingTask.id, {
      title: editTitle.trim(),
      description: editDescription.trim(),
      priority: editPriority,
      columnId: editColumnId,
      dueDate: editDueDate || undefined,
    });

    setIsEditDialogOpen(false);
    setEditingTask(null);
    toast.success(t('Tugas berhasil diperbarui!'));
  };

  const filteredList = assignments.filter((item) => {
    const matchesSearch =
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (item.channelName && item.channelName.toLowerCase().includes(searchQuery.toLowerCase()));

    const matchesHub = selectedColonyFilter === 'all' || item.colonyId === selectedColonyFilter;

    if (!matchesSearch || !matchesHub) return false;

    if (colonies && colonies.length > 0 && item.colonyId && item.colonyId !== 'anticeil') {
      const colonyExists = colonies.some((c) => c.id === item.colonyId);
      if (!colonyExists) return false;
    }

    const isDone = item.columnId === 'done';
    const isOverdue = item.dueDate && dayjs(item.dueDate).isBefore(now, 'day') && !isDone;

    if (activeTab === 'completed') return isDone;
    if (activeTab === 'overdue') return isOverdue;
    if (activeTab === 'upcoming') {
      return !isDone && item.dueDate && dayjs(item.dueDate).isAfter(now, 'day');
    }
    return !isDone;
  });

  const handleToggle = (item: AssignmentItem) => {
    const isCurrentlyDone = item.columnId === 'done';
    const willBeDone = !isCurrentlyDone;

    if (willBeDone) {
      try {
        confetti({
          particleCount: 50,
          spread: 60,
          origin: { y: 0.8 },
        });
      } catch {}
      toast.success(t('Tugas ditandai selesai! 🎉'));
    }

    onToggleComplete?.(item.id, willBeDone);
  };

  const totalActive = assignments.filter((a) => a.columnId !== 'done').length;
  const totalDone = assignments.filter((a) => a.columnId === 'done').length;
  const totalOverdue = assignments.filter(
    (a) => a.columnId !== 'done' && a.dueDate && dayjs(a.dueDate).isBefore(now, 'day')
  ).length;

  return (
    <div className="flex-1 flex flex-col h-full min-h-0 bg-background overflow-hidden select-none">
      <AssignmentsToolbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        totalActive={totalActive}
        totalDone={totalDone}
        totalOverdue={totalOverdue}
        colonies={colonies}
        selectedColonyFilter={selectedColonyFilter}
        onColonyFilterChange={setSelectedColonyFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onOpenSidebar={onOpenSidebar}
        horizontalPadding={horizontalPadding}
      />

      <ScrollArea className="flex-1 min-h-0">
        <div className={cn(LAYOUT_PAGE_SPACING.BODY_HORIZONTAL, verticalPadding)}>
        <div className="w-full space-y-3">
          {filteredList.length === 0 ? (
            <EmptyState
              icon={
                activeTab === 'completed' ? (
                  <CheckCircle2 className="w-8 h-8 stroke-[1.8] text-primary/80" />
                ) : activeTab === 'overdue' ? (
                  <AlertCircle className="w-8 h-8 stroke-[1.8] text-primary/80" />
                ) : (
                  <Backpack className="w-8 h-8 stroke-[1.8] text-primary/80" />
                )
              }
              title={
                activeTab === 'completed'
                  ? t('Belum ada tugas yang selesai')
                  : activeTab === 'overdue'
                  ? t('Hebat! Tidak ada tugas yang terlewat')
                  : t('Tidak ada tugas yang perlu dikerjakan')
              }
              description={t('Tugas yang di-assign kepada Anda di channel Kanban colony komunitas akan otomatis terkumpul di halaman ini.')}
            />
          ) : (
            filteredList.map((item) => (
              <AssignmentCard
                key={item.id}
                item={item}
                now={now}
                onToggle={handleToggle}
                onOpenBoard={onOpenBoard}
                onEdit={onUpdateAssignment ? handleOpenEdit : undefined}
                onDelete={onDeleteAssignment}
              />
            ))
          )}
        </div>
        </div>
      </ScrollArea>

      <AssignmentEditDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        editTitle={editTitle}
        setEditTitle={setEditTitle}
        editDescription={editDescription}
        setEditDescription={setEditDescription}
        editPriority={editPriority}
        setEditPriority={setEditPriority}
        editColumnId={editColumnId}
        setEditColumnId={setEditColumnId}
        editDueDate={editDueDate}
        setEditDueDate={setEditDueDate}
        onSubmit={handleSaveEdit}
      />
    </div>
  );
}
