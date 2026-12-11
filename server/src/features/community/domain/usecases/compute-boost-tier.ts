export function computeBoostTier(boostsCount: number): number {
  const count = Math.max(0, Number(boostsCount) || 0);
  if (count >= 14) return 3;
  if (count >= 7) return 2;
  if (count >= 2) return 1;
  return 0;
}
