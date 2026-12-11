export function parseDurationToSeconds(raw?: string | null): number {
  if (!raw || typeof raw !== 'string') return 0;
  const s = raw.trim().toLowerCase();
  if (!s) return 0;

  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(s)) {
    const nums = s.split(':').map((n) => Number(n));
    if (nums.length === 2) return nums[0] * 60 + nums[1];
    if (nums.length === 3) return nums[0] * 3600 + nums[1] * 60 + nums[2];
  }

  let total = 0;
  const hrMatch = s.match(/(\d+)\s*(h|hr|hrs|jam)/);
  const minMatch = s.match(/(\d+)\s*(m|min|mins|menit)/);
  const secMatch = s.match(/(\d+)\s*(s|sec|secs|detik)/);
  if (hrMatch) total += Number(hrMatch[1]) * 3600;
  if (minMatch) total += Number(minMatch[1]) * 60;
  if (secMatch) total += Number(secMatch[1]);
  if (total > 0) return total;

  const plainNum = Number(s.replace(/[^0-9.]/g, ''));
  return Number.isFinite(plainNum) && plainNum > 0 ? Math.round(plainNum * 60) : 0;
}
