interface TaskCompletionState {
  columnId?: string;
  completedAt?: string | null;
}

export function isTaskCompleted(task: TaskCompletionState): boolean {
  return task.columnId === 'done' || Boolean(task.completedAt);
}

export type { TaskCompletionState };
