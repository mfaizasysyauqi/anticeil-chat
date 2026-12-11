import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, signPrincipalToken } from '../../../../core/infrastructure/db';
import { ensureIdentityChangeTables, isUsernameReservedOrTaken } from '../../../users/data/repositories/identity-change.service';
import { ensureCoreAuthTables, generateApId, resolveUniqueUsername } from './auth.ids';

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
