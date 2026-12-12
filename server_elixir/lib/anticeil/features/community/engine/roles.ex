defmodule Anticeil.Features.Community.Engine.Roles do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  @max_roles 250

  def max_roles, do: @max_roles

  def get_roles(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query(
             "SELECT * FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC, created_at ASC",
             [hub_id]
           ) do
        {:ok, rows} when rows != [] -> Enum.map(rows, &map_role_row/1)
        _ -> nil
      end

    from_db ||
      case State.get(:memory_roles) do
        %{} = roles ->
          case roles[hub_id] do
            list when is_list(list) and list != [] -> list
            _ -> nil
          end

        _ ->
          nil
      end ||
      default_roles(hub_id)
  end

  defp default_roles(hub_id) do
    [
      %{
        "id" => "role-owner",
        "hubId" => hub_id,
        "name" => "Owner",
        "color" => "#ef4444",
        "permissions" => ["ADMINISTRATOR", "MANAGE_CHANNELS", "KICK_MEMBERS", "BAN_MEMBERS"]
      },
      %{
        "id" => "role-admin",
        "hubId" => hub_id,
        "name" => "Admin",
        "color" => "#8b5cf6",
        "permissions" => ["MANAGE_CHANNELS", "KICK_MEMBERS", "MANAGE_WEBHOOKS"]
      },
      %{
        "id" => "role-mod",
        "hubId" => hub_id,
        "name" => "Moderator",
        "color" => "#3b82f6",
        "permissions" => ["KICK_MEMBERS", "MANAGE_MESSAGES"]
      },
      %{
        "id" => "role-member",
        "hubId" => hub_id,
        "name" => "Member",
        "color" => "#64748b",
        "permissions" => ["SEND_MESSAGES", "ATTACH_FILES", "ADD_REACTIONS"]
      }
    ]
  end

  defp map_role_row(r) do
    %{
      "id" => r["id"],
      "hubId" => r["hub_id"],
      "name" => r["name"],
      "color" => r["color"] || "#6366f1",
      "permissions" => parse_json(r["permissions"], ["SEND_MESSAGES"]),
      "position" => r["position"] || 0,
      "hoist" => r["hoist"] == true,
      "mentionable" => r["mentionable"] != false,
      "icon" => r["icon"] || nil,
      "style" => r["style"] || "solid",
      "requirements" => parse_json(r["requirements"], %{})
    }
  end

  def create_role(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]

        if name in [nil, ""] do
          {:error, 400, %{message: "Nama peran wajib diisi"}}
        else
          memory_count = length((State.get(:memory_roles) || %{})[hub_id] || [])

          db_count =
            case Db.query(
                   "SELECT COUNT(*)::int AS cnt FROM anticeil_community_roles WHERE hub_id = $1",
                   [hub_id]
                 ) do
              {:ok, [row | _]} -> to_int(row["cnt"])
              _ -> 0
            end

          existing_count = max(memory_count, db_count)

          if existing_count >= @max_roles do
            {:error, 400,
             %{
               error: "COLONY_ROLE_LIMIT_REACHED",
               message: "Maksimal #{@max_roles} role per Colony telah tercapai."
             }}
          else
            id = "role_#{System.system_time(:millisecond)}_#{random_suffix()}"

            role = %{
              "id" => id,
              "hubId" => hub_id,
              "name" => name,
              "color" => body["color"] || "#6366f1",
              "permissions" => body["permissions"] || ["SEND_MESSAGES"],
              "position" => existing_count,
              "hoist" => body["hoist"] == true,
              "mentionable" => body["mentionable"] != false,
              "icon" => body["icon"] || nil,
              "style" => body["style"] || "solid",
              "requirements" => body["requirements"] || %{}
            }

            Db.query(
              "INSERT INTO anticeil_community_roles (id, hub_id, name, color, permissions, position, hoist, mentionable, icon, style, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)",
              [
                id,
                hub_id,
                name,
                role["color"],
                Jason.encode!(role["permissions"]),
                role["position"],
                role["hoist"],
                role["mentionable"],
                role["icon"],
                role["style"],
                Jason.encode!(role["requirements"])
              ]
            )

            State.update(:memory_roles, fn roles ->
              roles = if is_map(roles), do: roles, else: %{}
              Map.update(roles, hub_id, [role], &(&1 ++ [role]))
            end)

            KvParity.persist_core_store_kv("roles", State.get(:memory_roles))

            Anticeil.Features.Community.Audit.action(
              caller_id,
              hub_id,
              "ROLE_CREATED",
              name,
              %{
                "_targetId" => id,
                "color" => role["color"]
              }
            )

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_ROLE_CREATED", %{
              "hubId" => hub_id,
              "role" => role
            })

            {:ok, 201, role}
          end
        end
    end
  end

  def update_role(caller_id, hub_id, role_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        color = body["color"]
        permissions = body["permissions"]
        position = body["position"]
        hoist = body["hoist"]
        mentionable = body["mentionable"]
        icon = body["icon"]
        icon_provided = Map.has_key?(body, "icon")
        style = body["style"]
        requirements = body["requirements"]

        perms_json =
          if permissions != nil,
            do: if(is_binary(permissions), do: permissions, else: Jason.encode!(permissions)),
            else: nil

        reqs_json =
          if requirements != nil,
            do: if(is_binary(requirements), do: requirements, else: Jason.encode!(requirements)),
            else: nil

        Db.query(
          """
          UPDATE anticeil_community_roles
          SET name = COALESCE($1, name),
              color = COALESCE($2, color),
              permissions = CASE WHEN $3::text IS NOT NULL THEN $3::text ELSE permissions END,
              position = COALESCE($4, position),
              hoist = COALESCE($7, hoist),
              mentionable = COALESCE($8, mentionable),
              icon = CASE WHEN $9::boolean THEN NULLIF($10::text, '') ELSE icon END,
              style = COALESCE($11, style),
              requirements = CASE WHEN $12::text IS NOT NULL THEN $12::text ELSE requirements END
          WHERE hub_id = $5 AND id = $6
          """,
          [
            name,
            color,
            perms_json,
            if(position != nil, do: position, else: nil),
            hub_id,
            role_id,
            if(is_boolean(hoist), do: hoist, else: nil),
            if(is_boolean(mentionable), do: mentionable, else: nil),
            icon_provided,
            icon || "",
            style,
            reqs_json
          ]
        )

        row =
          case Db.query("SELECT * FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2", [
                 hub_id,
                 role_id
               ]) do
            {:ok, [r | _]} -> r
            _ -> nil
          end

        updated_role =
          if row do
            map_role_row(row)
          else
            role_from_memory(hub_id, role_id, body)
          end

        KvParity.persist_core_store_kv("roles", State.get(:memory_roles))

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "ROLE_UPDATED",
          updated_role["name"] || name || role_id,
          %{"_targetId" => role_id, "color" => color, "permissions" => permissions}
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_ROLE_UPDATED", %{
          "hubId" => hub_id,
          "role" => updated_role
        })

        {:ok, updated_role}
    end
  end

  defp role_from_memory(hub_id, role_id, body) do
    roles = State.get(:memory_roles) || %{}
    list = if is_map(roles), do: roles[hub_id] || [], else: []
    existing = Enum.find(list, &(is_map(&1) and &1["id"] == role_id))

    role =
      if existing do
        existing
        |> merge_if("name", body["name"])
        |> merge_if("color", body["color"])
        |> merge_if("permissions", body["permissions"])
        |> merge_if("position", body["position"])
        |> merge_if("hoist", body["hoist"])
        |> merge_if("mentionable", body["mentionable"])
        |> merge_if("icon", body["icon"])
        |> merge_if("style", body["style"])
        |> merge_if("requirements", body["requirements"])
      else
        %{
          "id" => role_id,
          "hubId" => hub_id,
          "name" => body["name"] || "Role",
          "color" => body["color"] || "#6366f1",
          "permissions" => body["permissions"] || ["SEND_MESSAGES"],
          "position" => body["position"] || 0,
          "hoist" => body["hoist"] == true,
          "mentionable" => body["mentionable"] != false,
          "icon" => body["icon"] || nil,
          "style" => body["style"] || "solid",
          "requirements" => body["requirements"] || %{}
        }
      end

    next_list =
      if existing,
        do: Enum.map(list, &if(&1["id"] == role_id, do: role, else: &1)),
        else: list ++ [role]

    State.update(:memory_roles, fn roles ->
      roles = if is_map(roles), do: roles, else: %{}
      Map.put(roles, hub_id, next_list)
    end)

    role
  end

  def delete_role(caller_id, hub_id, role_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query("DELETE FROM anticeil_community_roles WHERE hub_id = $1 AND id = $2", [
          hub_id,
          role_id
        ])

        State.update(:memory_roles, fn roles ->
          roles = if is_map(roles), do: roles, else: %{}
          list = Map.get(roles, hub_id, [])
          Map.put(roles, hub_id, Enum.reject(list, &(is_map(&1) and &1["id"] == role_id)))
        end)

        KvParity.persist_core_store_kv("roles", State.get(:memory_roles))

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "ROLE_DELETED",
          role_id,
          %{
            "_targetId" => role_id
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_ROLE_DELETED", %{
          "hubId" => hub_id,
          "roleId" => role_id
        })

        {:ok, %{success: true, id: role_id}}
    end
  end

  defp merge_if(map, _key, nil), do: map
  defp merge_if(map, key, value), do: Map.put(map, key, value)

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
