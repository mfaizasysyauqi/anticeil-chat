import type { AssignmentItem } from '../entities/assignment';

export interface UpdateAssignmentInput {
  title?: string;
  description?: string;
  columnId?: string;
  priority?: string;
  dueDate?: string;
  completedAt?: string | null;
  isCompleted?: boolean;
}

export interface AssignmentsRepository {
  getAssignments: (channelId?: string, colonyId?: string) => Promise<AssignmentItem[]>;
  createAssignment: (data: Partial<AssignmentItem>) => Promise<AssignmentItem>;
  updateAssignment: (id: string, data: UpdateAssignmentInput) => Promise<{ success: boolean; id: string }>;
  deleteAssignment: (id: string) => Promise<{ success: boolean; id: string }>;
}
