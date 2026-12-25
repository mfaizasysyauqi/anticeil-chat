defmodule Anticeil.Features.Auth.Service.Tables do
  @core_tables_key {__MODULE__, :core_tables_checked}

  @create_user_identity """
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
  """

  @create_auth_action_token """
  CREATE TABLE IF NOT EXISTS "auth_action_token" (
    id VARCHAR(21) PRIMARY KEY,
    created TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    "identityId" VARCHAR(21) NOT NULL,
    type VARCHAR NOT NULL,
    "tokenHash" VARCHAR NOT NULL UNIQUE,
    "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL,
    "usedAt" TIMESTAMP WITH TIME ZONE
  )
  """

  @create_user """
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
  """

  @create_platform """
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
  """

  @create_project """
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
  """

  def ensure_core_auth_tables do
    if :persistent_term.get(@core_tables_key, false) do
      :ok
    else
      setup_core_tables()
    end
  end

  defp setup_core_tables do
    with {:ok, _} <- Anticeil.Core.Db.exec_script(@create_user_identity),
         {:ok, _} <- Anticeil.Core.Db.exec_script(@create_auth_action_token),
         {:ok, _} <- Anticeil.Core.Db.exec_script(@create_user),
         {:ok, _} <- Anticeil.Core.Db.exec_script(@create_platform),
         {:ok, _} <- Anticeil.Core.Db.exec_script(@create_project) do
      safe_alter_statements()
      Anticeil.Features.Users.Identity.Tables.ensure_identity_change_tables()
      :persistent_term.put(@core_tables_key, true)
      :ok
    end
  end

  defp safe_alter_statements do
    statements = [
      ~s|ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "imageUrl" VARCHAR|,
      ~s|ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "username" VARCHAR|,
      ~s|ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "usernameUpdatedAt" TIMESTAMP WITH TIME ZONE|,
      ~s|ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "lastLoggedInPlatformId" VARCHAR(21)|,
      ~s|ALTER TABLE "user_identity" ADD COLUMN IF NOT EXISTS "tokenVersion" VARCHAR|,
      ~s|CREATE INDEX IF NOT EXISTS "idx_auth_action_token_identity" ON "auth_action_token" ("identityId", type)|,
      ~s|ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "externalId" VARCHAR|,
      ~s|ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "lastActiveDate" TIMESTAMP WITH TIME ZONE|,
      """
      UPDATE "user_identity"
      SET "username" = CONCAT(
        COALESCE(NULLIF(LEFT(REGEXP_REPLACE(LOWER(SPLIT_PART(email, '@', 1)), '[^a-z0-9_]', '_', 'g'), 18), ''), 'user'),
        '_',
        LOWER(SUBSTRING(id FROM 1 FOR 6))
      )
      WHERE "username" IS NULL OR TRIM("username") = ''
      """
    ]

    Enum.each(statements, fn statement ->
      case Anticeil.Core.Db.query(statement) do
        {:ok, _} -> :ok
        _ -> :ok
      end
    end)
  end
end
