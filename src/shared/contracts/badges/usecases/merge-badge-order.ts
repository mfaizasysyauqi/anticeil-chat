interface MergeBadgeOrderParams {
  unlockedIds: string[];
  savedOrder: string[];
  draftOrder?: string[] | null;
}

export function mergeBadgeOrder({
  unlockedIds,
  savedOrder,
  draftOrder,
}: MergeBadgeOrderParams): string[] {
  if (draftOrder) return draftOrder;
  const saved = savedOrder.filter((id) => unlockedIds.includes(id));
  const rest = unlockedIds.filter((id) => !saved.includes(id));
  return [...saved, ...rest];
}

export type { MergeBadgeOrderParams };
