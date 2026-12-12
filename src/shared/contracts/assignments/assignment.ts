import type { KanbanCard } from '@/shared/contracts/kanban/index';

export type AssignmentItem = KanbanCard;

export type AssignmentTab = 'assigned_to_me' | 'upcoming' | 'overdue' | 'completed';
