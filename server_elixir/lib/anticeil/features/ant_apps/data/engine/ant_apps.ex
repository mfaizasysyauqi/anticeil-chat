defmodule Anticeil.Features.AntApps.Data.Engine.AntApps do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_apps(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query(
             "SELECT * FROM anticeil_ant_apps WHERE hub_id = $1 ORDER BY installed_at DESC",
             [
               hub_id
             ]
           ) do
        {:ok, rows} when rows != [] ->
          Enum.map(rows, fn r ->
            %{
              "id" => r["app_id"],
              "name" => r["name"],
              "description" => r["description"] || "",
              "category" => r["category"] || "Utilities",
              "icon" => r["icon"],
              "banner" => r["banner"],
              "badge" => r["badge"],
              "verified" => r["verified"] == true,
              "slashCommands" => parse_json(r["slash_commands"], []),
              "permissions" => parse_json(r["permissions"], []),
              "allowedChannels" => parse_json(r["allowed_channels"], []),
              "settings" => parse_json(r["settings"], %{}),
              "enabled" => r["enabled"] != false,
              "installedBy" => r["installed_by"] || "Admin",
              "installedAt" => Time.to_js_iso(r["installed_at"])
            }
          end)

        _ ->
          case Db.query(
                 "SELECT installed_ant_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
                 [hub_id]
               ) do
            {:ok, [hub_row | _]} ->
              case parse_json(hub_row["installed_ant_apps"], []) do
                list when is_list(list) and list != [] -> list
                _ -> nil
              end

            _ ->
              nil
          end
      end

    from_db ||
      case Anticeil.Core.Kv.get("colony_apps_#{hub_id}", nil) do
        list when is_list(list) -> list
        _ -> nil
      end ||
      case Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id)) do
        %{"installedAntApps" => list} when is_list(list) -> list
        %{"installedApps" => list} when is_list(list) -> list
        _ -> []
      end
  end

  def install_app(caller_id, hub_id, app_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        app_data = %{
          "id" => app_id,
          "name" => body["name"] || app_id,
          "description" => body["description"] || "",
          "category" => body["category"] || "Utilities",
          "icon" => body["icon"] || "🤖",
          "banner" => body["banner"] || "",
          "badge" => body["badge"] || "Colony Bot",
          "verified" => if(body["verified"] != nil, do: body["verified"] == true, else: true),
          "slashCommands" =>
            if(is_list(body["slashCommands"]),
              do: body["slashCommands"],
              else: List.wrap(body["commands"] || [])
            ),
          "permissions" =>
            if(is_list(body["permissions"]),
              do: body["permissions"],
              else: ["Send Messages", "Embed Links", "Use Slash Commands"]
            ),
          "allowedChannels" =>
            if(is_list(body["allowedChannels"]), do: body["allowedChannels"], else: []),
          "settings" => if(is_map(body["settings"]), do: body["settings"], else: %{}),
          "enabled" => true,
          "installedBy" => caller_name(caller_id),
          "installedAt" => Time.now_iso()
        }

        row_id = "app_#{hub_id}_#{app_id}"

        Db.query(
          """
          INSERT INTO anticeil_ant_apps (
              id, hub_id, app_id, name, description, category, icon, banner, badge, verified,
              slash_commands, permissions, allowed_channels, settings, enabled, installed_by, installed_at, updated_at
          ) VALUES (
              $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
              $11, $12, $13, $14, true, $15, NOW(), NOW()
          )
          ON CONFLICT (hub_id, app_id) DO UPDATE SET
              name = EXCLUDED.name,
              description = EXCLUDED.description,
              category = EXCLUDED.category,
              icon = EXCLUDED.icon,
              banner = EXCLUDED.banner,
              badge = EXCLUDED.badge,
              verified = EXCLUDED.verified,
              slash_commands = EXCLUDED.slash_commands,
              permissions = EXCLUDED.permissions,
              enabled = true,
              updated_at = NOW()
          """,
          [
            row_id,
            hub_id,
            app_id,
            app_data["name"],
            app_data["description"],
            app_data["category"],
            app_data["icon"],
            app_data["banner"],
            app_data["badge"],
            app_data["verified"],
            Jason.encode!(app_data["slashCommands"]),
            Jason.encode!(app_data["permissions"]),
            Jason.encode!(app_data["allowedChannels"]),
            Jason.encode!(app_data["settings"]),
            app_data["installedBy"]
          ]
        )

        sync_hub_installed_ant_apps(hub_id, app_id, app_data, :install)
        sync_bot_member(hub_id, app_id, :install)
        sync_kv_apps(hub_id, app_id, app_data, :install)

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "APP_INSTALLED",
          app_data["name"],
          %{
            "_targetId" => app_id,
            "appId" => app_id,
            "permissions" => app_data["permissions"]
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COLONY_APP_INSTALLED", %{
          "hubId" => hub_id,
          "app" => app_data
        })

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_JOINED", %{
          "hubId" => hub_id,
          "member" => %{
            "id" => "bot_#{app_id}",
            "name" => app_data["name"],
            "role" => "bot",
            "roleLabel" => "Bot",
            "avatarUrl" => app_data["icon"],
            "isBot" => true
          }
        })

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", %{"id" => hub_id})
        {:ok, %{success: true, app: app_data}}
    end
  end

  def uninstall_app(caller_id, hub_id, app_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        Db.query("DELETE FROM anticeil_ant_apps WHERE hub_id = $1 AND app_id = $2", [
          hub_id,
          app_id
        ])

        sync_hub_installed_ant_apps(hub_id, app_id, nil, :uninstall)
        sync_bot_member(hub_id, app_id, :uninstall)
        sync_kv_apps(hub_id, app_id, nil, :uninstall)

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "APP_UNINSTALLED",
          app_id,
          %{
            "_targetId" => app_id,
            "appId" => app_id
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COLONY_APP_UNINSTALLED", %{
          "hubId" => hub_id,
          "appId" => app_id
        })

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_REMOVED", %{
          "hubId" => hub_id,
          "userId" => "bot_#{app_id}"
        })

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", %{"id" => hub_id})
        {:ok, %{success: true, appId: app_id}}
    end
  end

  defp sync_hub_installed_ant_apps(hub_id, app_id, app_data, mode) do
    hub_row =
      case Db.query("SELECT installed_ant_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
             hub_id
           ]) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    current =
      case hub_row && parse_json(hub_row["installed_ant_apps"], []) do
        list when is_list(list) -> list
        _ -> []
      end

    next =
      case mode do
        :install ->
          (Enum.reject(current, &(is_map(&1) and &1["id"] == app_id)) ++ [app_data])
          |> Enum.reject(&is_nil/1)

        :uninstall ->
          Enum.reject(current, &(is_map(&1) and &1["id"] == app_id))
      end

    Db.query(
      "UPDATE anticeil_community_hubs SET installed_ant_apps = $1, updated_at = NOW() WHERE id = $2",
      [
        Jason.encode!(next),
        hub_id
      ]
    )

    State.update(:memory_hubs, fn hubs ->
      Enum.map(hubs || [], fn hub ->
        if is_map(hub) and hub["id"] == hub_id do
          Map.put(hub, "installedAntApps", next)
        else
          hub
        end
      end)
    end)
  end

  defp sync_bot_member(hub_id, app_id, :install) do
    Db.query(
      """
      INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label)
      VALUES ($1, $2, $3, 'bot', 'Bot')
      ON CONFLICT (hub_id, user_id) DO UPDATE SET role = 'bot', role_label = 'Bot'
      """,
      ["mem_#{hub_id}_bot_#{app_id}", hub_id, "bot_#{app_id}"]
    )

    State.update(:memory_hub_members, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}
      members = Map.get(existing, hub_id, %{})
      Map.put(existing, hub_id, Map.put(members, "bot_#{app_id}", "bot"))
    end)
  end

  defp sync_bot_member(hub_id, app_id, :uninstall) do
    Db.query("DELETE FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2", [
      hub_id,
      "bot_#{app_id}"
    ])

    State.update(:memory_hub_members, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}
      members = Map.get(existing, hub_id, %{})
      Map.put(existing, hub_id, Map.delete(members, "bot_#{app_id}"))
    end)
  end

  defp sync_kv_apps(hub_id, app_id, app_data, mode) do
    key = "colony_apps_#{hub_id}"
    existing = Anticeil.Core.Kv.get(key, [])
    existing = if is_list(existing), do: existing, else: []

    next =
      case mode do
        :install -> Enum.reject(existing, &(is_map(&1) and &1["id"] == app_id)) ++ [app_data]
        :uninstall -> Enum.reject(existing, &(is_map(&1) and &1["id"] == app_id))
      end

    Anticeil.Core.Kv.set(key, next)
  end

  def update_app_permissions(caller_id, hub_id, app_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        permissions = body["permissions"]
        allowed_channels = body["allowedChannels"]
        enabled = body["enabled"]
        settings = body["settings"]

        Db.query(
          """
          UPDATE anticeil_ant_apps
          SET permissions = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE permissions END,
              allowed_channels = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE allowed_channels END,
              enabled = COALESCE($3, enabled),
              settings = CASE WHEN $4::text IS NOT NULL THEN $4 ELSE settings END,
              updated_at = NOW()
          WHERE hub_id = $5 AND app_id = $6
          """,
          [
            if(permissions, do: Jason.encode!(permissions), else: nil),
            if(allowed_channels, do: Jason.encode!(allowed_channels), else: nil),
            if(is_boolean(enabled), do: enabled, else: nil),
            if(settings, do: Jason.encode!(settings), else: nil),
            hub_id,
            app_id
          ]
        )

        sync_installed_ant_apps(hub_id, app_id, permissions, allowed_channels, enabled, settings)
        sync_kv(hub_id, app_id, permissions, allowed_channels, enabled, settings)

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "APP_PERMISSIONS_UPDATED",
          app_id,
          %{
            "_targetId" => app_id,
            "permissions" => permissions,
            "allowedChannels" => allowed_channels,
            "enabled" => enabled
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COLONY_APP_UPDATED", %{
          "hubId" => hub_id,
          "appId" => app_id,
          "permissions" => permissions,
          "allowedChannels" => allowed_channels,
          "enabled" => enabled
        })

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", %{"id" => hub_id})

        {:ok,
         %{
           success: true,
           appId: app_id,
           permissions: permissions,
           allowedChannels: allowed_channels,
           enabled: enabled
         }}
    end
  end

  defp sync_installed_ant_apps(hub_id, app_id, permissions, allowed_channels, enabled, settings) do
    case Db.query("SELECT installed_ant_apps FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
           hub_id
         ]) do
      {:ok, [row | _]} ->
        case parse_json(row["installed_ant_apps"], []) do
          list when is_list(list) ->
            updated =
              Enum.map(list, fn app ->
                if is_map(app) and app["id"] == app_id do
                  app
                  |> then(
                    &if(permissions != nil, do: Map.put(&1, "permissions", permissions), else: &1)
                  )
                  |> then(
                    &if(allowed_channels != nil,
                      do: Map.put(&1, "allowedChannels", allowed_channels),
                      else: &1
                    )
                  )
                  |> then(&if(enabled != nil, do: Map.put(&1, "enabled", enabled), else: &1))
                  |> then(&if(settings != nil, do: Map.put(&1, "settings", settings), else: &1))
                else
                  app
                end
              end)

            Db.query(
              "UPDATE anticeil_community_hubs SET installed_ant_apps = $1, updated_at = NOW() WHERE id = $2",
              [
                Jason.encode!(updated),
                hub_id
              ]
            )

            State.update(:memory_hubs, fn hubs ->
              Enum.map(hubs || [], fn hub ->
                if is_map(hub) and hub["id"] == hub_id,
                  do: Map.put(hub, "installedAntApps", updated),
                  else: hub
              end)
            end)

          _ ->
            :ok
        end

      _ ->
        :ok
    end
  end

  defp sync_kv(hub_id, app_id, permissions, allowed_channels, enabled, settings) do
    key = "colony_apps_#{hub_id}"
    existing = Anticeil.Core.Kv.get(key, [])

    if is_list(existing) do
      Anticeil.Core.Kv.set(
        key,
        Enum.map(existing, fn app ->
          if is_map(app) and app["id"] == app_id do
            app
            |> then(
              &if(permissions != nil, do: Map.put(&1, "permissions", permissions), else: &1)
            )
            |> then(
              &if(allowed_channels != nil,
                do: Map.put(&1, "allowedChannels", allowed_channels),
                else: &1
              )
            )
            |> then(&if(enabled != nil, do: Map.put(&1, "enabled", enabled), else: &1))
            |> then(&if(settings != nil, do: Map.put(&1, "settings", settings), else: &1))
          else
            app
          end
        end)
      )
    end
  end

  defp caller_name(caller_id) do
    case Anticeil.Features.Community.Engine.Users.get_profile(caller_id) do
      %{"name" => name} when name not in [nil, ""] -> name
      _ -> "Admin"
    end
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback
end
