import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { dbQuery, kvGet, signPrincipalToken } from '../../infrastructure/db';
import { ensureIdentityChangeTables, isUsernameReservedOrTaken } from '../users/identity-change.service';

const ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export function generateApId(length = 21): string {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return out;
}

let coreTablesChecked = false;

export async function ensureCoreAuthTables(): Promise<void> {
  if (coreTablesChecked) return;
  try {
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS "user_identity" (
        id VARCHAR(21) PRIMARY KEY,
        created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        email VARCHAR NOT NULL UNIQUE,
        password VARCHAR NOT NULL,
        "trackEvents" BOOLEAN,
        "newsLetter" BOOLEAN,
        verified BOOLEAN NOT NULL DEFAULT TRUE,
        "firstName" VARCHAR NOT NULL,
        "lastName" VARCHAR NOT NULL,
        "tokenVersion" VARCHAR,
        provider VARCHAR NOT NULL,
        "imageUrl" VARCHAR,
        username VARCHAR NOT NULL UNIQUE,
        "usernameUpdatedAt" TIMESTAMP WITH TIME ZONE,
        "lastLoggedInPlatformId" VARCHAR(21)
      )
    `);
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS "user" (
        id VARCHAR(21) PRIMARY KEY,
        created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        status VARCHAR NOT NULL,
        "platformRole" VARCHAR NOT NULL,
        "identityId" VARCHAR(21) NOT NULL,
        "externalId" VARCHAR,
        "platformId" VARCHAR(21),
        "lastActiveDate" TIMESTAMP WITH TIME ZONE
      )
    `);
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS "platform" (
        id VARCHAR(21) PRIMARY KEY,
        created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "ownerId" VARCHAR(21) NOT NULL,
        name VARCHAR NOT NULL,
        "primaryColor" VARCHAR NOT NULL,
        "themeColors" JSONB,
        "logoIconUrl" VARCHAR NOT NULL,
        "fullLogoUrl" VARCHAR NOT NULL,
        "favIconUrl" VARCHAR NOT NULL,
        "cloudAuthEnabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "googleAuthEnabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "allowedAuthDomains" VARCHAR[] NOT NULL DEFAULT '{}',
        "allowedEmbedOrigins" VARCHAR[] NOT NULL DEFAULT '{}',
        "ssoDomain" VARCHAR,
        "ssoDomainVerification" JSONB,
        "enforceAllowedAuthDomains" BOOLEAN NOT NULL DEFAULT FALSE,
        "emailAuthEnabled" BOOLEAN NOT NULL DEFAULT TRUE,
        "autoCreatePersonalProjects" BOOLEAN NOT NULL DEFAULT TRUE,
        "federatedAuthProviders" JSONB,
        "pinnedPieces" VARCHAR[] NOT NULL DEFAULT '{}',
        "pieceSelectorConfig" JSONB
      )
    `);
    await dbQuery(`
      CREATE TABLE IF NOT EXISTS "project" (
        id VARCHAR(21) PRIMARY KEY,
        created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        updated TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        deleted TIMESTAMP WITH TIME ZONE,
        "ownerId" VARCHAR(21) NOT NULL,
        "displayName" VARCHAR NOT NULL,
        type VARCHAR NOT NULL,
        "platformId" VARCHAR(21) NOT NULL,
        "externalId" VARCHAR,
        "maxConcurrentJobs" INTEGER,
        icon JSONB NOT NULL DEFAULT '{"color":"BLUE"}',
        "releasesEnabled" BOOLEAN NOT NULL DEFAULT FALSE,
        "notifyFlowOwnerOnFailure" BOOLEAN NOT NULL DEFAULT FALSE,
        metadata JSONB,
        "poolId" VARCHAR(21),
        "pieceSetId" VARCHAR(21),
        "workerGroupId" VARCHAR,
        "executionDataRetentionDays" INTEGER,
        sensitive BOOLEAN NOT NULL DEFAULT FALSE
      )
    `);
    const safeAlterStatements = [
      'ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR',
      'ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "username" VARCHAR',
      'ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "usernameUpdatedAt" TIMESTAMP WITH TIME ZONE',
      'ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "lastLoggedInPlatformId" VARCHAR(21)',
      'ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "tokenVersion" VARCHAR',
      'ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "externalId" VARCHAR',
      'ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "lastActiveDate" TIMESTAMP WITH TIME ZONE',
      `UPDATE "user_identity"
       SET "username" = CONCAT(
         COALESCE(NULLIF(LEFT(REGEXP_REPLACE(LOWER(SPLIT_PART(email, '@', 1)), '[^a-z0-9_]', '_', 'g'), 18), ''), 'user'),
         '_',
         LOWER(SUBSTRING(id FROM 1 FOR 6))
       )
       WHERE "username" IS NULL OR TRIM("username") = ''`,
    ];
    for (const stmt of safeAlterStatements) {
      try {
        await dbQuery(stmt);
      } catch {}
    }
    await ensureIdentityChangeTables();
    coreTablesChecked = true;
  } catch {
    // Retry on next request if initial database connection was not ready yet
  }
}

async function resolveUniqueUsername(email: string, preferred?: string): Promise<string> {
  const baseRaw = (preferred || email.split('@')[0] || 'user')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = (baseRaw.length >= 3 ? baseRaw : `user_${baseRaw || 'ap'}`).slice(0, 24);

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate =
      attempt === 0 ? base : `${base.slice(0, 18)}_${crypto.randomBytes(2).toString('hex')}`;
    const check = await isUsernameReservedOrTaken(candidate);
    if (!check.taken && !check.heldByOther) return candidate;
  }
  return `u_${generateApId(8).toLowerCase()}`;
}

export async function runEnterpriseDomainCapture(
  userId?: string | null,
  email?: string | null
): Promise<any[]> {
  if (!email || !email.includes('@')) return [];
  const domain = email.split('@')[1]?.toLowerCase().trim();
  if (!domain) return [];

  const joinedColonies: any[] = [];
  const cleanUserId = userId && userId !== 'default-user' && userId !== 'me' ? userId : null;

  try {
    const hubs = await dbQuery<any>(
      `SELECT id, name, description, tier, sso_enabled, allowed_email_domains, default_channel_id, domain_verified
       FROM anticeil_community_hubs
       WHERE tier = 'royal'
         AND COALESCE(sso_enabled, TRUE) = TRUE
         AND COALESCE(domain_verified, FALSE) = TRUE`
    );
    for (const h of hubs || []) {
      let allowed: string[] = [];
      try {
        allowed = Array.isArray(h.allowed_email_domains)
          ? h.allowed_email_domains
          : typeof h.allowed_email_domains === 'string'
          ? JSON.parse(h.allowed_email_domains || '[]')
          : [];
      } catch {
        allowed = [];
      }
      const normalized = allowed.map((d) => String(d).toLowerCase().trim().replace(/^@/, ''));
      if (!normalized.includes(domain)) continue;

      if (cleanUserId) {
        const banCheck = await dbQuery<any>(
          'SELECT 1 FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
          [h.id, cleanUserId]
        );
        if (banCheck.length > 0) continue;

        const existingMember = await dbQuery<any>(
          'SELECT id FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1',
          [h.id, cleanUserId]
        );
        if (existingMember.length === 0) {
          await dbQuery(
            `INSERT INTO anticeil_community_members (id, hub_id, user_id, role, joined_at)
             VALUES ($1, $2, $3, 'member', NOW())
             ON CONFLICT DO NOTHING`,
            [`mem_sso_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, h.id, cleanUserId]
          );
          await dbQuery(
            `INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details)
             VALUES ($1, $2, 'SSO_JIT_JOIN', $3, $4, $5)`,
            [
              `audit_sso_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              h.id,
              email,
              h.name || h.id,
              JSON.stringify({ domain, method: 'domain_capture' }),
            ]
          ).catch(() => {});
        }
      }

      joinedColonies.push({
        id: h.id,
        name: h.name,
        description: h.description,
        tier: h.tier,
        ssoEnabled: Boolean(h.sso_enabled),
        allowedEmailDomains: normalized,
        defaultChannelId: h.default_channel_id || undefined,
        domainVerified: Boolean(h.domain_verified),
        role: 'member',
      });
    }
    return joinedColonies;
  } catch {}

  const kvColonies = await kvGet<any[]>('community_colonies', []);
  for (const colony of Array.isArray(kvColonies) ? kvColonies : []) {
    if (colony?.tier !== 'royal' || colony?.ssoEnabled === false || !colony?.domainVerified) continue;
    const allowed = Array.isArray(colony.allowedEmailDomains)
      ? colony.allowedEmailDomains.map((d: any) => String(d).toLowerCase().trim().replace(/^@/, ''))
      : [];
    if (allowed.includes(domain)) {
      joinedColonies.push({ ...colony, role: colony.role || 'member' });
    }
  }
  return joinedColonies;
}

export async function provisionAndIssueSession(params: {
  email: string;
  firstName: string;
  lastName: string;
  imageUrl?: string | null;
  provider: string;
  passwordHash?: string;
}) {
  await ensureCoreAuthTables();

  const cleanEmail = params.email.toLowerCase().trim();
  const firstName = (params.firstName || cleanEmail.split('@')[0] || 'User').trim();
  const lastName = (params.lastName || firstName || 'User').trim();
  const imageUrl = params.imageUrl || null;

  let identityRows = await dbQuery<any>(
    'SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1',
    [cleanEmail]
  );
  let identity = identityRows[0];

  if (!identity) {
    const id = generateApId();
    const tokenVersion = generateApId();
    const username = await resolveUniqueUsername(cleanEmail, `${firstName}${lastName}`);
    const pwHash =
      params.passwordHash || (await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10));

    await dbQuery(
      `INSERT INTO "user_identity"
         (id, email, password, "trackEvents", "newsLetter", verified, "firstName", "lastName", "tokenVersion", provider, "imageUrl", username)
       VALUES ($1, $2, $3, TRUE, FALSE, TRUE, $4, $5, $6, $7, $8, $9)`,
      [id, cleanEmail, pwHash, firstName, lastName, tokenVersion, params.provider, imageUrl, username]
    );
    identity = {
      id,
      email: cleanEmail,
      firstName,
      lastName,
      tokenVersion,
      provider: params.provider,
      imageUrl,
      username,
    };
  } else {
    if (imageUrl && identity.imageUrl !== imageUrl) {
      await dbQuery('UPDATE "user_identity" SET "imageUrl" = $1, updated = NOW() WHERE id = $2', [
        imageUrl,
        identity.id,
      ]);
      identity.imageUrl = imageUrl;
    }
    if (!identity.username || String(identity.username).trim().length < 3) {
      const username = await resolveUniqueUsername(cleanEmail, identity.firstName);
      await dbQuery('UPDATE "user_identity" SET username = $1, updated = NOW() WHERE id = $2', [
        username,
        identity.id,
      ]);
      identity.username = username;
    }
    if (!identity.tokenVersion) {
      const tokenVersion = generateApId();
      await dbQuery('UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = $2', [
        tokenVersion,
        identity.id,
      ]);
      identity.tokenVersion = tokenVersion;
    }
  }

  let userRows = await dbQuery<any>(
    `SELECT * FROM "user"
     WHERE "identityId" = $1
     ORDER BY CASE WHEN "platformId" = $2 THEN 0 ELSE 1 END, created ASC
     LIMIT 1`,
    [identity.id, identity.lastLoggedInPlatformId || '']
  );
  let user = userRows[0];

  if (!user) {
    const userId = generateApId();
    const platformId = generateApId();
    const projectId = generateApId();
    const logoUrl = `${env.frontendUrl}/favicon.ico`;

    await dbQuery(
      `INSERT INTO "user" (id, status, "platformRole", "identityId", "platformId")
       VALUES ($1, 'ACTIVE', 'ADMIN', $2, NULL)`,
      [userId, identity.id]
    );
    await dbQuery(
      `INSERT INTO "platform"
         (id, "ownerId", name, "primaryColor", "logoIconUrl", "fullLogoUrl", "favIconUrl", "cloudAuthEnabled", "googleAuthEnabled", "allowedAuthDomains", "allowedEmbedOrigins", "enforceAllowedAuthDomains", "emailAuthEnabled", "autoCreatePersonalProjects", "pinnedPieces")
       VALUES ($1, $2, $3, '#6e41e2', $4, $4, $4, TRUE, TRUE, '{}', '{}', FALSE, TRUE, TRUE, '{}')`,
      [platformId, userId, `${firstName}'s Workspace`, logoUrl]
    );
    await dbQuery('UPDATE "user" SET "platformId" = $1, status = $2 WHERE id = $3', [
      platformId,
      'ACTIVE',
      userId,
    ]);
    await dbQuery(
      `INSERT INTO "project" (id, "ownerId", "displayName", type, "platformId", icon)
       VALUES ($1, $2, $3, 'PERSONAL', $4, '{"color":"BLUE"}'::jsonb)`,
      [projectId, userId, `${firstName}'s Project`, platformId]
    );

    userRows = await dbQuery<any>('SELECT * FROM "user" WHERE id = $1 LIMIT 1', [userId]);
    user = userRows[0];
  }

  let platformId = user.platformId;
  if (!platformId) {
    platformId = generateApId();
    const logoUrl = `${env.frontendUrl}/favicon.ico`;
    await dbQuery(
      `INSERT INTO "platform"
         (id, "ownerId", name, "primaryColor", "logoIconUrl", "fullLogoUrl", "favIconUrl", "cloudAuthEnabled", "googleAuthEnabled", "allowedAuthDomains", "allowedEmbedOrigins", "enforceAllowedAuthDomains", "emailAuthEnabled", "autoCreatePersonalProjects", "pinnedPieces")
       VALUES ($1, $2, $3, '#6e41e2', $4, $4, $4, TRUE, TRUE, '{}', '{}', FALSE, TRUE, TRUE, '{}')`,
      [platformId, user.id, `${identity.firstName || 'User'}'s Workspace`, logoUrl]
    );
    await dbQuery('UPDATE "user" SET "platformId" = $1 WHERE id = $2', [platformId, user.id]);
    user.platformId = platformId;
  }

  if (user.status !== 'ACTIVE') {
    await dbQuery('UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2', ['ACTIVE', user.id]);
    user.status = 'ACTIVE';
  }

  await dbQuery('UPDATE "user_identity" SET "lastLoggedInPlatformId" = $1 WHERE id = $2', [
    platformId,
    identity.id,
  ]);

  await runEnterpriseDomainCapture(user.id, identity.email).catch(() => []);

  let projRows = await dbQuery<{ id: string }>(
    'SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1',
    [platformId]
  );
  let projectId = projRows[0]?.id;
  if (!projectId) {
    projectId = generateApId();
    await dbQuery(
      `INSERT INTO "project" (id, "ownerId", "displayName", type, "platformId", icon)
       VALUES ($1, $2, $3, 'PERSONAL', $4, '{"color":"BLUE"}'::jsonb)`,
      [projectId, user.id, `${identity.firstName || 'Personal'}'s Project`, platformId]
    );
  }

  const token = signPrincipalToken({
    id: user.id,
    type: 'USER',
    platform: { id: platformId },
    projectId,
    tokenVersion: identity.tokenVersion,
  });

  return {
    id: user.id,
    created: user.created,
    updated: user.updated,
    email: identity.email,
    firstName: identity.firstName,
    lastName: identity.lastName,
    username: identity.username,
    imageUrl: identity.imageUrl,
    trackEvents: identity.trackEvents,
    newsLetter: identity.newsLetter,
    verified: identity.verified,
    platformId,
    platformRole: user.platformRole,
    status: user.status,
    externalId: user.externalId,
    projectId,
    token,
  };
}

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
