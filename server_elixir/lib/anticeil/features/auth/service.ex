defmodule AnticeilChatApi.Features.Auth.Service do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.{Db, Ids, Jwt}
  alias AnticeilChatApi.Features.Users.Identity.{Holds, Tables}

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
    with {:ok, _} <- Db.exec_script(@create_user_identity),
         {:ok, _} <- Db.exec_script(@create_user),
         {:ok, _} <- Db.exec_script(@create_platform),
         {:ok, _} <- Db.exec_script(@create_project) do
      safe_alter_statements()
      Tables.ensure_identity_change_tables()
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
      case Db.query(statement) do
        {:ok, _} -> :ok
        _ -> :ok
      end
    end)
  end

  def resolve_unique_username(email, preferred \\ nil) do
    base_raw =
      (preferred || String.split(to_string(email), "@") |> List.first() || "user")
      |> String.downcase()
      |> String.replace(~r/[^a-z0-9_]/, "_")
      |> String.replace(~r/^_+|_+$/, "")

    base =
      if(String.length(base_raw) >= 3,
        do: base_raw,
        else: "user_#{if base_raw == "", do: "ap", else: base_raw}"
      )
      |> String.slice(0, 24)

    Enum.find_value(0..9, fn attempt ->
      candidate =
        if attempt == 0 do
          base
        else
          String.slice(base, 0, 18) <>
            "_" <> Base.encode16(:crypto.strong_rand_bytes(2), case: :lower)
        end

      check = Holds.is_username_reserved_or_taken(candidate)

      if not check.taken and not check.heldByOther do
        candidate
      end
    end) || "u_" <> String.downcase(Ids.generate_ap_id(8))
  end

  def provision_and_issue_session(params) do
    ensure_core_auth_tables()

    email = params.email |> to_string() |> String.downcase() |> String.trim()

    first_name =
      case params[:firstName] || params["firstName"] do
        value when is_binary(value) and value != "" -> String.trim(value)
        _ -> email |> String.split("@") |> List.first() |> Kernel.||("User")
      end

    last_name =
      case params[:lastName] || params["lastName"] do
        value when is_binary(value) and value != "" -> String.trim(value)
        _ -> first_name
      end

    image_url = params[:imageUrl] || params["imageUrl"] || nil
    provider = params[:provider] || params["provider"] || "EMAIL"
    password_hash = params[:passwordHash] || params["passwordHash"]

    identity = find_identity(email)

    identity =
      if identity do
        identity
        |> maybe_update_image(image_url)
        |> maybe_update_username(email)
        |> maybe_update_token_version()
      else
        create_identity(%{
          email: email,
          first_name: first_name,
          last_name: last_name,
          image_url: image_url,
          provider: provider,
          password_hash: password_hash
        })
      end

    user = find_or_create_user(identity)

    platform_id = ensure_platform(user, identity)
    user = ensure_active(user)
    set_last_logged_in_platform(identity, platform_id)
    run_enterprise_domain_capture(user["id"], identity["email"])
    project_id = ensure_project(user, identity, platform_id)

    token =
      Jwt.sign(%{
        "id" => user["id"],
        "type" => "USER",
        "platform" => %{"id" => platform_id},
        "projectId" => project_id,
        "tokenVersion" => identity["tokenVersion"]
      })

    %{
      "id" => user["id"],
      "created" => user["created"],
      "updated" => user["updated"],
      "email" => identity["email"],
      "firstName" => identity["firstName"],
      "lastName" => identity["lastName"],
      "username" => identity["username"],
      "imageUrl" => identity["imageUrl"],
      "trackEvents" => identity["trackEvents"],
      "newsLetter" => identity["newsLetter"],
      "verified" => identity["verified"],
      "platformId" => platform_id,
      "platformRole" => user["platformRole"],
      "status" => user["status"],
      "externalId" => user["externalId"],
      "projectId" => project_id,
      "token" => token
    }
  end

  defp find_identity(email) do
    case Db.query(~s|SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1|, [
           email
         ]) do
      {:ok, [row | _]} -> row
      _ -> nil
    end
  end

  defp maybe_update_image(identity, image_url) do
    if image_url && identity["imageUrl"] != image_url do
      Db.query(~s|UPDATE "user_identity" SET "imageUrl" = $1, updated = NOW() WHERE id = $2|, [
        image_url,
        identity["id"]
      ])

      Map.put(identity, "imageUrl", image_url)
    else
      identity
    end
  end

  defp maybe_update_username(identity, email) do
    username = identity["username"]

    if username == nil or String.length(String.trim(to_string(username))) < 3 do
      new_username = resolve_unique_username(email, identity["firstName"])

      Db.query(~s|UPDATE "user_identity" SET username = $1, updated = NOW() WHERE id = $2|, [
        new_username,
        identity["id"]
      ])

      Map.put(identity, "username", new_username)
    else
      identity
    end
  end

  defp maybe_update_token_version(identity) do
    if identity["tokenVersion"] do
      identity
    else
      token_version = Ids.generate_ap_id()

      Db.query(~s|UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = $2|, [
        token_version,
        identity["id"]
      ])

      Map.put(identity, "tokenVersion", token_version)
    end
  end

  defp create_identity(params) do
    id = Ids.generate_ap_id()
    token_version = Ids.generate_ap_id()
    username = resolve_unique_username(params.email, "#{params.first_name}#{params.last_name}")

    password_hash =
      params.password_hash ||
        Bcrypt.hash_pwd_salt(
          :crypto.strong_rand_bytes(32) |> Base.encode16(case: :lower),
          log_rounds: 10
        )

    {:ok, _} =
      Db.query(
        """
        INSERT INTO "user_identity"
          (id, email, password, "trackEvents", "newsLetter", verified, "firstName", "lastName", "tokenVersion", provider, "imageUrl", username)
        VALUES ($1, $2, $3, TRUE, FALSE, TRUE, $4, $5, $6, $7, $8, $9)
        """,
        [
          id,
          params.email,
          password_hash,
          params.first_name,
          params.last_name,
          token_version,
          params.provider,
          params.image_url,
          username
        ]
      )

    %{
      "id" => id,
      "email" => params.email,
      "firstName" => params.first_name,
      "lastName" => params.last_name,
      "tokenVersion" => token_version,
      "provider" => params.provider,
      "imageUrl" => params.image_url,
      "username" => username
    }
  end

  defp find_or_create_user(identity) do
    sql = """
    SELECT * FROM "user"
    WHERE "identityId" = $1
    ORDER BY CASE WHEN "platformId" = $2 THEN 0 ELSE 1 END, created ASC
    LIMIT 1
    """

    case Db.query(sql, [identity["id"], identity["lastLoggedInPlatformId"] || ""]) do
      {:ok, [user | _]} -> user
      _ -> create_user_with_platform(identity)
    end
  end

  defp create_user_with_platform(identity) do
    user_id = Ids.generate_ap_id()
    platform_id = Ids.generate_ap_id()
    project_id = Ids.generate_ap_id()
    logo_url = "#{Env.frontend_url()}/favicon.ico"

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO "user" (id, status, "platformRole", "identityId", "platformId") VALUES ($1, 'ACTIVE', 'ADMIN', $2, NULL)|,
        [user_id, identity["id"]]
      )

    insert_platform(
      platform_id,
      user_id,
      "#{identity["firstName"] || "User"}'s Workspace",
      logo_url
    )

    {:ok, _} =
      Db.query(~s|UPDATE "user" SET "platformId" = $1, status = $2 WHERE id = $3|, [
        platform_id,
        "ACTIVE",
        user_id
      ])

    {:ok, _} =
      Db.query(
        ~s|INSERT INTO "project" (id, "ownerId", "displayName", type, "platformId", icon) VALUES ($1, $2, $3, 'PERSONAL', $4, '{"color":"BLUE"}'::jsonb)|,
        [project_id, user_id, "#{identity["firstName"] || "User"}'s Project", platform_id]
      )

    case Db.query(~s|SELECT * FROM "user" WHERE id = $1 LIMIT 1|, [user_id]) do
      {:ok, [user | _]} -> user
      _ -> %{"id" => user_id, "platformId" => platform_id, "status" => "ACTIVE"}
    end
  end

  defp ensure_platform(user, identity) do
    if user["platformId"] do
      user["platformId"]
    else
      platform_id = Ids.generate_ap_id()
      logo_url = "#{Env.frontend_url()}/favicon.ico"

      insert_platform(
        platform_id,
        user["id"],
        "#{identity["firstName"] || "User"}'s Workspace",
        logo_url
      )

      Db.query(~s|UPDATE "user" SET "platformId" = $1 WHERE id = $2|, [platform_id, user["id"]])
      platform_id
    end
  end

  defp insert_platform(platform_id, owner_id, name, logo_url) do
    Db.query(
      """
      INSERT INTO "platform"
        (id, "ownerId", name, "primaryColor", "logoIconUrl", "fullLogoUrl", "favIconUrl", "cloudAuthEnabled", "googleAuthEnabled", "allowedAuthDomains", "allowedEmbedOrigins", "enforceAllowedAuthDomains", "emailAuthEnabled", "autoCreatePersonalProjects", "pinnedPieces")
      VALUES ($1, $2, $3, '#6e41e2', $4, $4, $4, TRUE, TRUE, '{}', '{}', FALSE, TRUE, TRUE, '{}')
      """,
      [platform_id, owner_id, name, logo_url]
    )
  end

  defp ensure_active(user) do
    if user["status"] != "ACTIVE" do
      Db.query(~s|UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2|, [
        "ACTIVE",
        user["id"]
      ])

      Map.put(user, "status", "ACTIVE")
    else
      user
    end
  end

  defp set_last_logged_in_platform(identity, platform_id) do
    Db.query(~s|UPDATE "user_identity" SET "lastLoggedInPlatformId" = $1 WHERE id = $2|, [
      platform_id,
      identity["id"]
    ])
  end

  defp ensure_project(user, identity, platform_id) do
    case Db.query(
           ~s|SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1|,
           [platform_id]
         ) do
      {:ok, [%{"id" => project_id} | _]} ->
        project_id

      _ ->
        project_id = Ids.generate_ap_id()

        Db.query(
          ~s|INSERT INTO "project" (id, "ownerId", "displayName", type, "platformId", icon) VALUES ($1, $2, $3, 'PERSONAL', $4, '{"color":"BLUE"}'::jsonb)|,
          [
            project_id,
            user["id"],
            "#{identity["firstName"] || "Personal"}'s Project",
            platform_id
          ]
        )

        project_id
    end
  end

  def run_enterprise_domain_capture(user_id, email) do
    if is_nil(email) or not String.contains?(to_string(email), "@") do
      []
    else
      domain =
        email
        |> to_string()
        |> String.split("@")
        |> List.last()
        |> String.downcase()
        |> String.trim()

      if domain == "" do
        []
      else
        clean_user_id = if user_id in [nil, "default-user", "me"], do: nil, else: user_id
        capture_from_hubs(domain, email, clean_user_id)
      end
    end
  end

  defp capture_from_hubs(domain, email, clean_user_id) do
    case Db.query("""
         SELECT id, name, description, tier, sso_enabled, allowed_email_domains, default_channel_id, domain_verified
         FROM anticeil_community_hubs
         WHERE tier = 'royal'
           AND COALESCE(sso_enabled, TRUE) = TRUE
           AND COALESCE(domain_verified, FALSE) = TRUE
         """) do
      {:ok, hubs} ->
        Enum.reduce(hubs, [], fn hub, acc ->
          allowed = normalize_domains(hub["allowed_email_domains"])

          if domain in allowed do
            join_hub_if_possible(hub, clean_user_id, email, domain)
            acc ++ [hub_to_colony(hub, allowed)]
          else
            acc
          end
        end)

      {:error, _} ->
        capture_from_kv(domain)
    end
  end

  defp join_hub_if_possible(_hub, nil, _email, _domain), do: :ok

  defp join_hub_if_possible(hub, user_id, email, domain) do
    banned =
      match?(
        {:ok, [_ | _]},
        Db.query(
          "SELECT 1 FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
          [
            hub["id"],
            user_id
          ]
        )
      )

    existing_member =
      match?(
        {:ok, [_ | _]},
        Db.query(
          "SELECT id FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
          [
            hub["id"],
            user_id
          ]
        )
      )

    if not banned and not existing_member do
      Db.query(
        """
        INSERT INTO anticeil_community_members (id, hub_id, user_id, role, joined_at)
        VALUES ($1, $2, $3, 'member', NOW())
        ON CONFLICT DO NOTHING
        """,
        ["mem_sso_#{System.system_time(:millisecond)}_#{random_suffix()}", hub["id"], user_id]
      )

      Db.query(
        """
        INSERT INTO anticeil_community_audit_log (id, hub_id, action, actor_name, target_name, details)
        VALUES ($1, $2, 'SSO_JIT_JOIN', $3, $4, $5)
        """,
        [
          "audit_sso_#{System.system_time(:millisecond)}_#{random_suffix()}",
          hub["id"],
          email,
          hub["name"] || hub["id"],
          Jason.encode!(%{"domain" => domain, "method" => "domain_capture"})
        ]
      )
    end

    :ok
  end

  defp hub_to_colony(hub, allowed) do
    %{
      "id" => hub["id"],
      "name" => hub["name"],
      "description" => hub["description"],
      "tier" => hub["tier"],
      "ssoEnabled" => truthy(hub["sso_enabled"]),
      "allowedEmailDomains" => allowed,
      "defaultChannelId" => hub["default_channel_id"],
      "domainVerified" => truthy(hub["domain_verified"]),
      "role" => "member"
    }
  end

  defp capture_from_kv(domain) do
    colonies = AnticeilChatApi.Core.Kv.get("community_colonies", [])

    colonies
    |> List.wrap()
    |> Enum.filter(fn colony ->
      colony["tier"] == "royal" and colony["ssoEnabled"] != false and
        truthy(colony["domainVerified"]) and
        domain in normalize_domains(colony["allowedEmailDomains"])
    end)
    |> Enum.map(fn colony -> Map.put(colony, "role", colony["role"] || "member") end)
  end

  defp normalize_domains(value) when is_list(value) do
    value |> Enum.map(&normalize_domain/1) |> Enum.reject(&(&1 == ""))
  end

  defp normalize_domains(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> normalize_domains(decoded)
      _ -> []
    end
  end

  defp normalize_domains(_), do: []

  defp normalize_domain(domain) do
    domain |> to_string() |> String.downcase() |> String.trim() |> String.replace(~r/^@/, "")
  end

  defp truthy(value), do: value in [true, 1, "1", "true", "t"]

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def exchange_google_code(code, redirect_uri \\ nil) do
    token_response =
      Req.post!(
        "https://oauth2.googleapis.com/token",
        form: [
          client_id: Env.google_client_id(),
          client_secret: Env.google_client_secret(),
          code: code,
          grant_type: "authorization_code",
          redirect_uri: redirect_uri || Env.google_redirect_uri()
        ]
      )

    token_data = token_response.body || %{}

    if token_response.status >= 400 or not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "Google OAuth token exchange failed")
    end

    user_response =
      Req.get!("https://www.googleapis.com/oauth2/v3/userinfo",
        headers: [{"authorization", "Bearer #{token_data["access_token"]}"}]
      )

    profile = user_response.body || %{}

    if user_response.status >= 400 or not is_map(profile) or profile["email"] == nil do
      raise "Failed to fetch Google user info"
    end

    email = to_string(profile["email"])

    %{
      email: email,
      firstName:
        to_string(
          profile["given_name"] || profile["name"] || String.split(email, "@") |> List.first()
        ),
      lastName: to_string(profile["family_name"] || profile["given_name"] || "User"),
      imageUrl: if(profile["picture"], do: to_string(profile["picture"]), else: nil)
    }
  end

  def exchange_github_code(code) do
    client_id = Env.github_client_id()
    client_secret = Env.github_client_secret()

    if client_id == "" or client_secret == "" do
      raise "GitHub OAuth belum dikonfigurasi."
    end

    token_response =
      Req.post!(
        "https://github.com/login/oauth/access_token",
        json: %{
          client_id: client_id,
          client_secret: client_secret,
          code: code,
          redirect_uri: Env.google_redirect_uri()
        },
        headers: [{"accept", "application/json"}]
      )

    token_data = token_response.body || %{}

    if not is_map(token_data) or token_data["access_token"] == nil do
      raise oauth_error(token_data, "GitHub OAuth token exchange failed")
    end

    headers = [
      {"accept", "application/vnd.github+json"},
      {"authorization", "Bearer #{token_data["access_token"]}"},
      {"user-agent", "anticeil-chat-api"}
    ]

    gh_user = Req.get!("https://api.github.com/user", headers: headers).body || %{}
    gh_emails = Req.get!("https://api.github.com/user/emails", headers: headers).body || []

    primary_email =
      gh_user["email"] ||
        case gh_emails do
          list when is_list(list) ->
            case Enum.find(list, & &1["primary"]) do
              nil -> List.first(list)
              email_entry -> email_entry
            end
            |> then(fn entry -> if is_map(entry), do: entry["email"], else: nil end)

          _ ->
            nil
        end

    if primary_email in [nil, ""] do
      raise "Tidak dapat membaca email akun GitHub"
    end

    parts =
      (gh_user["name"] || gh_user["login"] || "User")
      |> to_string()
      |> String.trim()
      |> String.split(~r/\s+/)

    %{
      email: to_string(primary_email),
      firstName: List.first(parts) || "User",
      lastName:
        parts
        |> Enum.drop(1)
        |> Enum.join(" ")
        |> then(&if(&1 == "", do: List.first(parts) || "User", else: &1)),
      imageUrl: if(gh_user["avatar_url"], do: to_string(gh_user["avatar_url"]), else: nil)
    }
  end

  defp oauth_error(token_data, fallback) when is_map(token_data) do
    token_data["error_description"] || token_data["error"] || fallback
  end

  defp oauth_error(_, fallback), do: fallback
end
