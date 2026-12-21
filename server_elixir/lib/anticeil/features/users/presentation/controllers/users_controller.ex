defmodule Anticeil.Features.Users.Presentation.Controllers.UsersController do
  use AnticeilWeb, :controller

  alias Anticeil.Core.{Db, Ids, Jwt, Kv, Principal, Users}
  alias Anticeil.Features.Auth.Service
  alias Anticeil.Features.Auth.Service.PasswordPolicy
  alias Anticeil.Features.Users.Identity.{Mutations, Resolution}
  alias Anticeil.Features.Users.Profile.Data

  def me(conn, _params) do
    case build_me_payload(conn) do
      {:error, conn} -> conn
      {:ok, _user_id, payload, conn} -> json(conn, payload)
    end
  end

  def bootstrap(conn, _params) do
    case build_me_payload(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, user_payload, conn} ->
        headers = Map.new(conn.req_headers)

        profile =
          case Anticeil.Features.Users.ProfilePayload.get_user_profile(user_id, "me") do
            {:ok, value} -> value
            value -> value
          end

        settings =
          case Anticeil.Features.Users.SettingsPayload.get_user_settings(user_id, "me") do
            {:ok, value} -> value
            value -> value
          end

        sessions =
          case Anticeil.Features.Community.Engine.Sessions.get_user_sessions(user_id, headers) do
            {:ok, value} -> value
            value -> value
          end

        json(conn, %{
          user: user_payload,
          profile: profile,
          settings: settings,
          family: Anticeil.Features.Family.State.format_family_state_for_user(user_id),
          twoFactor: Anticeil.Features.Users.TwoFactor.get_status(user_id),
          sessions: sessions,
          standing: Anticeil.Features.Community.Data.AccountStanding.for_user(user_id)
        })
    end
  end

  defp build_me_payload(conn) do
    principal = conn.assigns[:principal]
    user_id = principal_user_id(principal)

    if user_id == "" or user_id == "default-user" do
      {:error, conn |> put_status(401) |> json(%{message: "Unauthorized"})}
    else
      try do
        Service.ensure_core_auth_tables()

        user =
          try do
            Data.fetch_user_by_id(user_id)
          rescue
            _ -> nil
          end

        identity_status = Resolution.get_identity_change_status(user_id)

        if is_nil(user) do
          if principal_id(principal) do
            payload =
              %{
                id: user_id,
                email: principal["email"] || nil,
                name: identity_status.displayName
              }
              |> Map.merge(status_to_json(identity_status))

            {:ok, user_id, payload, conn}
          else
            {:error, conn |> put_status(404) |> json(%{message: "User not found"})}
          end
        else
          project_id =
            if user["platformId"] do
              Users.get_personal_project_id(user["platformId"])
            end

          response =
            user
            |> Map.merge(status_to_json(identity_status))
            |> Map.put(
              "projectId",
              principal["projectId"] || project_id
            )

          {:ok, user_id, Anticeil.Core.Json.normalize(response), conn}
        end
      rescue
        error ->
          {:error,
           conn
           |> put_status(500)
           |> json(%{message: "Failed to load current user", error: inspect(error)})}
      end
    end
  end

  def index(conn, params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, caller_id, conn} ->
        limit =
          params["limit"]
          |> parse_limit()

        principal = conn.assigns[:principal]
        platform_id = get_in(principal, ["platform", "id"]) || principal["platformId"]

        Service.ensure_core_auth_tables()
        rows = Data.fetch_users_list(platform_id, limit)

        if rows != [] do
          sanitized =
            Enum.map(rows, fn row ->
              if row["id"] == caller_id do
                row
              else
                Map.delete(row, "email")
              end
            end)

          json(conn, %{
            data: Anticeil.Core.Json.normalize(sanitized),
            next: nil,
            previous: nil
          })
        else
          kv_users = kv_users_fallback(caller_id, limit)
          json(conn, %{data: kv_users, next: nil, previous: nil})
        end
    end
  end

  def username_availability(conn, params) do
    caller_id =
      case principal_user_id(conn.assigns[:principal]) do
        "" -> nil
        "default-user" -> nil
        id -> id
      end

    result =
      Resolution.check_username_availability(to_string(params["username"] || ""), caller_id)

    json(conn, result)
  end

  def update_username(conn, params) do
    with_user(conn, fn user_id, conn ->
      case Mutations.update_my_username(
             user_id,
             Anticeil.Features.Users.Presentation.Validators.UsersRequestValidator.normalize_username(
               params["username"]
             )
           ) do
        {:ok, result} ->
          json(
            conn,
            %{
              success: true,
              unchanged: result[:unchanged] == true,
              reverted: result[:reverted] == true
            }
            |> Map.merge(status_to_json(result.status))
          )

        {:error, error} ->
          conn
          |> put_status(error.status)
          |> json(%{
            error: error.error,
            message: error.message,
            cooldownEndsAt: error[:cooldownEndsAt] || nil
          })
      end
    end)
  end

  def update_display_name(conn, params) do
    with_user(conn, fn user_id, conn ->
      combined =
        params["displayName"] ||
          params["name"] ||
          [params["firstName"], params["lastName"]]
          |> Enum.reject(&(&1 in [nil, ""]))
          |> Enum.join(" ")
          |> String.trim()

      case Mutations.update_my_display_name(user_id, combined || "") do
        {:ok, result} ->
          json(
            conn,
            %{
              success: true,
              unchanged: result[:unchanged] == true,
              reverted: result[:reverted] == true
            }
            |> Map.merge(status_to_json(result.status))
          )

        {:error, error} ->
          conn
          |> put_status(error.status)
          |> json(%{
            error: error.error,
            message: error.message,
            cooldownEndsAt: error[:cooldownEndsAt] || nil
          })
      end
    end)
  end

  def update_password(conn, params) do
    with_user(conn, fn user_id, conn ->
      new_password = params["newPassword"]

      case PasswordPolicy.validate(new_password) do
        {:error, message} ->
          conn |> put_status(400) |> json(%{message: message})

        :ok ->
          sql = """
          SELECT ui.id AS "identityId", ui.password
          FROM "user" u
          JOIN "user_identity" ui ON u."identityId" = ui.id
          WHERE u.id = $1 LIMIT 1
          """

          case Db.query(sql, [user_id]) do
            {:ok, [row | _]} ->
              prev_password = params["oldPassword"] || params["currentPassword"]
              password_hash = row["password"]

              cond do
                is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                    prev_password in [nil, ""] ->
                  conn
                  |> put_status(400)
                  |> json(%{message: "Konfirmasi password lama wajib diisi"})

                is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                    not Bcrypt.verify_pass(prev_password, password_hash) ->
                  conn |> put_status(400) |> json(%{message: "Password lama tidak sesuai"})

                true ->
                  hashed = Bcrypt.hash_pwd_salt(new_password, log_rounds: 10)
                  new_token_version = Ids.generate_ap_id()

                  Db.query(
                    ~s|UPDATE "user_identity" SET password = $1, "tokenVersion" = $2, updated = NOW() WHERE id = $3|,
                    [hashed, new_token_version, row["identityId"]]
                  )

                  Principal.invalidate_cache(user_id)
                  fresh_token = fresh_token_for(user_id, new_token_version)
                  json(conn, %{success: true, token: fresh_token})
              end

            _ ->
              conn |> put_status(404) |> json(%{message: "User tidak ditemukan"})
          end
      end
    end)
  end

  def update_email(conn, params) do
    with_user(conn, fn user_id, conn ->
      cleaned = (params["email"] || "") |> String.downcase() |> String.trim()

      if cleaned == "" or not Regex.match?(~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, cleaned) do
        conn |> put_status(400) |> json(%{message: "Format email tidak valid"})
      else
        sql = """
        SELECT ui.id AS "identityId", ui.password
        FROM "user" u
        JOIN "user_identity" ui ON u."identityId" = ui.id
        WHERE u.id = $1 LIMIT 1
        """

        case Db.query(sql, [user_id]) do
          {:ok, [row | _]} ->
            password = params["password"]
            password_hash = row["password"]

            cond do
              is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                  password in [nil, ""] ->
                conn
                |> put_status(400)
                |> json(%{message: "Konfirmasi password wajib diisi untuk mengubah email"})

              is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                  not Bcrypt.verify_pass(password, password_hash) ->
                conn |> put_status(400) |> json(%{message: "Konfirmasi password salah"})

              true ->
                duplicate =
                  Db.query(
                    ~s|SELECT id FROM "user_identity" WHERE LOWER(email) = LOWER($1) AND id != $2 LIMIT 1|,
                    [cleaned, row["identityId"]]
                  )

                if match?({:ok, [_ | _]}, duplicate) do
                  conn |> put_status(409) |> json(%{message: "Email sudah digunakan akun lain"})
                else
                  new_token_version = Ids.generate_ap_id()

                  Db.query(
                    ~s|UPDATE "user_identity" SET email = $1, "tokenVersion" = $2, updated = NOW() WHERE id = $3|,
                    [cleaned, new_token_version, row["identityId"]]
                  )

                  Principal.invalidate_cache(user_id)
                  fresh_token = fresh_token_for(user_id, new_token_version)
                  json(conn, %{email: cleaned, success: true, token: fresh_token})
                end
            end

          _ ->
            conn |> put_status(404) |> json(%{message: "User tidak ditemukan"})
        end
      end
    end)
  end

  def disable(conn, _params) do
    with_user(conn, fn user_id, conn ->
      Db.query(~s|UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2|, [
        "INACTIVE",
        user_id
      ])

      Db.query(
        ~s|UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2)|,
        [Ids.generate_ap_id(), user_id]
      )

      Principal.invalidate_cache(user_id)
      json(conn, %{success: true})
    end)
  end

  def delete_me(conn, params) do
    with_user(conn, fn user_id, conn ->
      password = params["password"]

      sql = """
      SELECT ui.id AS "identityId", ui.password
      FROM "user" u
      JOIN "user_identity" ui ON u."identityId" = ui.id
      WHERE u.id = $1 LIMIT 1
      """

      case Db.query(sql, [user_id]) do
        {:ok, [row | _]} ->
          password_hash = row["password"]

          cond do
            is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                password in [nil, ""] ->
              conn
              |> put_status(400)
              |> json(%{message: "Konfirmasi password wajib diisi untuk menghapus akun"})

            is_binary(password_hash) and String.starts_with?(password_hash, "$2") and
                not Bcrypt.verify_pass(password, password_hash) ->
              conn |> put_status(400) |> json(%{message: "Konfirmasi password salah"})

            true ->
              Db.query(~s|UPDATE "user" SET status = $1, updated = NOW() WHERE id = $2|, [
                "INACTIVE",
                user_id
              ])

              Db.query(
                ~s|UPDATE "user_identity" SET "tokenVersion" = $1 WHERE id = (SELECT "identityId" FROM "user" WHERE id = $2)|,
                [Ids.generate_ap_id(), user_id]
              )

              Principal.invalidate_cache(user_id)
              json(conn, %{success: true})
          end

        _ ->
          conn |> put_status(404) |> json(%{message: "User tidak ditemukan"})
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp require_auth_user_id(conn) do
    user_id = principal_user_id(conn.assigns[:principal])

    if user_id == "" or user_id in ["me", "default-user"] do
      conn = conn |> put_status(401) |> json(%{ok: false, message: "Authentication required"})
      {:error, conn}
    else
      {:ok, user_id, conn}
    end
  end

  defp principal_user_id(nil), do: ""
  defp principal_user_id(principal), do: to_string(principal["id"] || principal["sub"] || "")

  defp principal_id(nil), do: nil
  defp principal_id(principal), do: principal["id"]

  defp parse_limit(nil), do: 100

  defp parse_limit(value) do
    case Integer.parse(to_string(value)) do
      {number, _} -> number |> max(1) |> min(200)
      :error -> 100
    end
  end

  defp fresh_token_for(user_id, token_version) do
    platform_id =
      case Db.query(~s|SELECT "platformId" FROM "user" WHERE id = $1 LIMIT 1|, [user_id]) do
        {:ok, [row | _]} -> row["platformId"]
        _ -> nil
      end

    project_id = Users.get_personal_project_id(platform_id)

    payload =
      %{"id" => user_id, "type" => "USER", "tokenVersion" => token_version}
      |> then(fn map ->
        if platform_id, do: Map.put(map, "platform", %{"id" => platform_id}), else: map
      end)
      |> then(fn map -> if project_id, do: Map.put(map, "projectId", project_id), else: map end)

    Jwt.sign(payload)
  end

  defp kv_users_fallback(caller_id, limit) do
    Kv.entries()
    |> Enum.filter(fn {key, _} -> String.starts_with?(key, "user_profile_kv_") end)
    |> Enum.reduce_while([], fn {key, val}, acc ->
      uid = String.replace_prefix(key, "user_profile_kv_", "")
      prof = if is_map(val), do: val, else: %{}
      id_meta = Kv.get("identity_meta_kv_#{uid}", %{})
      id_meta = if is_map(id_meta), do: id_meta, else: %{}
      display_name = id_meta["displayName"] || prof["displayName"] || prof["name"] || uid
      [first_name | rest] = String.split(to_string(display_name), " ")

      user = %{
        id: uid,
        status: prof["accountStatus"] || "ACTIVE",
        firstName: first_name || uid,
        lastName: Enum.join(rest, " "),
        username: id_meta["username"] || prof["username"] || uid,
        imageUrl: prof["avatarUrl"] || nil
      }

      user = if uid == caller_id, do: Map.put(user, :email, prof["email"] || ""), else: user

      acc = acc ++ [user]

      if length(acc) >= limit, do: {:halt, acc}, else: {:cont, acc}
    end)
  end

  defp status_to_json(status) do
    Map.new(status, fn {key, value} ->
      {to_string(key), Anticeil.Core.Json.normalize(value)}
    end)
  end
end
