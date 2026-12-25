defmodule Anticeil.Features.Auth.Service.Session do
  alias Anticeil.Features.Auth.Data.AvatarCache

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

      check = Anticeil.Features.Users.Identity.Holds.is_username_reserved_or_taken(candidate)

      if not check.taken and not check.heldByOther do
        candidate
      end
    end) || "u_" <> String.downcase(Anticeil.Core.Ids.generate_ap_id(8))
  end

  def create_pending_identity(params) do
    Anticeil.Features.Auth.Service.Tables.ensure_core_auth_tables()

    email = params.email |> to_string() |> String.downcase() |> String.trim()

    first_name =
      case params[:first_name] || params["firstName"] do
        value when is_binary(value) and value != "" -> String.trim(value)
        _ -> email |> String.split("@") |> List.first() |> Kernel.||("User")
      end

    last_name =
      case params[:last_name] || params["lastName"] do
        value when is_binary(value) and value != "" -> String.trim(value)
        _ -> first_name
      end

    create_identity(%{
      email: email,
      first_name: first_name,
      last_name: last_name,
      image_url: nil,
      provider: params[:provider] || params["provider"] || "EMAIL",
      password_hash: params[:password_hash] || params["passwordHash"],
      verified: false
    })
  end

  def provision_and_issue_session(params) do
    Anticeil.Features.Auth.Service.Tables.ensure_core_auth_tables()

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

    full_name = Anticeil.Core.DisplayName.clamp("#{first_name} #{last_name}")
    [first_name | remaining] = String.split(full_name, " ", parts: 2)
    last_name = List.first(remaining) || ""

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

    Anticeil.Features.Auth.Service.DomainCapture.run_enterprise_domain_capture(
      user["id"],
      identity["email"]
    )

    project_id = ensure_project(user, identity, platform_id)

    token =
      Anticeil.Core.Jwt.sign(%{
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
    case Anticeil.Core.Db.query(
           ~s|SELECT * FROM "user_identity" WHERE LOWER(email) = LOWER($1) LIMIT 1|,
           [
             email
           ]
         ) do
      {:ok, [row | _]} -> row
      _ -> nil
    end
  end

  defp maybe_update_image(identity, image_url) do
    if image_url && identity["imageUrl"] != image_url do
      stored_url = AvatarCache.mirror(identity["id"], image_url)

      Anticeil.Core.Db.query(
        ~s|UPDATE "user_identity" SET "imageUrl" = $1, updated = NOW() WHERE id = $2|,
        [
          stored_url,
          identity["id"]
        ]
      )

      Map.put(identity, "imageUrl", stored_url)
    else
      identity
    end
  end

  defp maybe_update_username(identity, email) do
    username = identity["username"]

    if username == nil or String.length(String.trim(to_string(username))) < 3 do
      new_username = resolve_unique_username(email, identity["firstName"])

      Anticeil.Core.Db.query(
        ~s|UPDATE "user_identity" SET username = $1, updated = NOW() WHERE id = $2|,
        [
          new_username,
          identity["id"]
        ]
      )

      Map.put(identity, "username", new_username)
    else
      identity
    end
  end

  defp maybe_update_token_version(identity) do
    if identity["tokenVersion"] do
      identity
    else
      token_version = Anticeil.Core.Ids.generate_ap_id()

      Anticeil.Core.Db.query(~s|UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = $2|, [
        token_version,
        identity["id"]
      ])

      Map.put(identity, "tokenVersion", token_version)
    end
  end

  defp create_identity(params) do
    id = Anticeil.Core.Ids.generate_ap_id()
    token_version = Anticeil.Core.Ids.generate_ap_id()
    username = resolve_unique_username(params.email, "#{params.first_name}#{params.last_name}")
    verified = Map.get(params, :verified, true)

    password_hash =
      params.password_hash ||
        Bcrypt.hash_pwd_salt(
          :crypto.strong_rand_bytes(32) |> Base.encode16(case: :lower),
          log_rounds: 10
        )

    {:ok, _} =
      Anticeil.Core.Db.query(
        """
        INSERT INTO "user_identity"
          (id, email, password, "trackEvents", "newsLetter", verified, "firstName", "lastName", "tokenVersion", provider, "imageUrl", username)
        VALUES ($1, $2, $3, TRUE, FALSE, $10, $4, $5, $6, $7, $8, $9)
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
          username,
          verified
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
      "username" => username,
      "verified" => verified
    }
  end

  defp find_or_create_user(identity) do
    sql = """
    SELECT * FROM "user"
    WHERE "identityId" = $1
    ORDER BY CASE WHEN "platformId" = $2 THEN 0 ELSE 1 END, created ASC
    LIMIT 1
    """

    case Anticeil.Core.Db.query(sql, [identity["id"], identity["lastLoggedInPlatformId"] || ""]) do
      {:ok, [user | _]} -> user
      _ -> create_user_with_platform(identity)
    end
  end

  defp create_user_with_platform(identity) do
    user_id = Anticeil.Core.Ids.generate_ap_id()
    platform_id = Anticeil.Core.Ids.generate_ap_id()
    project_id = Anticeil.Core.Ids.generate_ap_id()
    logo_url = "#{Anticeil.Config.Env.frontend_url()}/favicon.ico"

    {:ok, _} =
      Anticeil.Core.Db.query(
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
      Anticeil.Core.Db.query(~s|UPDATE "user" SET "platformId" = $1, status = $2 WHERE id = $3|, [
        platform_id,
        "ACTIVE",
        user_id
      ])

    {:ok, _} =
      Anticeil.Core.Db.query(
        ~s|INSERT INTO "project" (id, "ownerId", "displayName", type, "platformId", icon) VALUES ($1, $2, $3, 'PERSONAL', $4, '{"color":"BLUE"}'::jsonb)|,
        [project_id, user_id, "#{identity["firstName"] || "User"}'s Project", platform_id]
      )

    case Anticeil.Core.Db.query(~s|SELECT * FROM "user" WHERE id = $1 LIMIT 1|, [user_id]) do
      {:ok, [user | _]} -> user
      _ -> %{"id" => user_id, "platformId" => platform_id, "status" => "ACTIVE"}
    end
  end

  defp ensure_platform(user, identity) do
    if user["platformId"] do
      user["platformId"]
    else
      platform_id = Anticeil.Core.Ids.generate_ap_id()
      logo_url = "#{Anticeil.Config.Env.frontend_url()}/favicon.ico"

      insert_platform(
        platform_id,
        user["id"],
        "#{identity["firstName"] || "User"}'s Workspace",
        logo_url
      )

      Anticeil.Core.Db.query(~s|UPDATE "user" SET "platformId" = $1 WHERE id = $2|, [
        platform_id,
        user["id"]
      ])

      platform_id
    end
  end

  defp insert_platform(platform_id, owner_id, name, logo_url) do
    Anticeil.Core.Db.query(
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
      Anticeil.Core.Db.query(~s|UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2|, [
        "ACTIVE",
        user["id"]
      ])

      Map.put(user, "status", "ACTIVE")
    else
      user
    end
  end

  defp set_last_logged_in_platform(identity, platform_id) do
    Anticeil.Core.Db.query(
      ~s|UPDATE "user_identity" SET "lastLoggedInPlatformId" = $1 WHERE id = $2|,
      [
        platform_id,
        identity["id"]
      ]
    )
  end

  defp ensure_project(user, identity, platform_id) do
    case Anticeil.Core.Db.query(
           ~s|SELECT id FROM "project" WHERE "platformId" = $1 AND deleted IS NULL ORDER BY created ASC LIMIT 1|,
           [platform_id]
         ) do
      {:ok, [%{"id" => project_id} | _]} ->
        project_id

      _ ->
        project_id = Anticeil.Core.Ids.generate_ap_id()

        Anticeil.Core.Db.query(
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
end
