import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../../../../core/config/env';
import { dbQuery, kvGet, signPrincipalToken } from '../../../../core/infrastructure/db';
import { ensureIdentityChangeTables, isUsernameReservedOrTaken } from '../../../users/data/repositories/identity-change.service';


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

export async function resolveUniqueUsername(email: string, preferred?: string): Promise<string> {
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
