import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, signPrincipalToken } from '../../../../core/infrastructure/db';
import { ensureIdentityChangeTables, isUsernameReservedOrTaken } from '../../../users/data/repositories/identity-change.service';


export async function exchangeGoogleCode(code: string, redirectUri?: string) {
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.google.clientId(),
      client_secret: env.google.clientSecret(),
      code,
      grant_type: 'authorization_code',
      redirect_uri: redirectUri || env.google.redirectUri(),
    }).toString(),
  });
  const tokenData = (await tokenRes.json().catch(() => ({}))) as any;
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Google OAuth token exchange failed');
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = (await userRes.json().catch(() => ({}))) as any;
  if (!userRes.ok || !profile.email) {
    throw new Error('Failed to fetch Google user info');
  }

  return {
    email: String(profile.email),
    firstName: String(profile.given_name || profile.name || profile.email.split('@')[0]),
    lastName: String(profile.family_name || profile.given_name || 'User'),
    imageUrl: profile.picture ? String(profile.picture) : null,
  };
}

export async function exchangeGithubCode(code: string) {
  const clientId = env.github.clientId();
  const clientSecret = env.github.clientSecret();
  if (!clientId || !clientSecret) {
    throw new Error('GitHub OAuth belum dikonfigurasi.');
  }

  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: env.google.redirectUri(),
    }),
  });
  const tokenData = (await tokenRes.json().catch(() => ({}))) as any;
  if (!tokenData.access_token) {
    throw new Error(tokenData.error_description || 'GitHub OAuth token exchange failed');
  }

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${tokenData.access_token}`,
    'User-Agent': 'anticeil-chat-api',
  };
  const [userRes, emailRes] = await Promise.all([
    fetch('https://api.github.com/user', { headers }),
    fetch('https://api.github.com/user/emails', { headers }),
  ]);
  const ghUser = (await userRes.json().catch(() => ({}))) as any;
  const ghEmails = (await emailRes.json().catch(() => [])) as any[];
  const primaryEmail =
    ghUser.email ||
    (Array.isArray(ghEmails) && (ghEmails.find((e) => e.primary)?.email || ghEmails[0]?.email));

  if (!primaryEmail) {
    throw new Error('Tidak dapat membaca email akun GitHub');
  }

  const parts = String(ghUser.name || ghUser.login || 'User').trim().split(/\s+/);
  return {
    email: String(primaryEmail),
    firstName: parts[0] || 'User',
    lastName: parts.slice(1).join(' ') || parts[0] || 'User',
    imageUrl: ghUser.avatar_url ? String(ghUser.avatar_url) : null,
  };
}
