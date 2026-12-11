import type { FriendMember } from '../entities';

export function deduplicateUsers(users: FriendMember[]): FriendMember[] {
  const seenIds = new Set<string>();
  const seenEmails = new Set<string>();
  const seenUsernames = new Set<string>();
  const result: FriendMember[] = [];
  for (const u of users) {
    if (!u || !u.id) continue;
    const normEmail = u.email ? u.email.toLowerCase().trim() : '';
    const normUsername = u.username ? u.username.toLowerCase().trim() : '';
    if (seenIds.has(u.id)) continue;
    if (normEmail && seenEmails.has(normEmail)) continue;
    if (normUsername && seenUsernames.has(normUsername)) continue;
    seenIds.add(u.id);
    if (normEmail) seenEmails.add(normEmail);
    if (normUsername) seenUsernames.add(normUsername);
    result.push(u);
  }
  return result;
}
