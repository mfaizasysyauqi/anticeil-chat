defmodule AnticeilChatApi.Features.Community.Engine.DiscoverTemplates do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Boost.Ledger
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity, State}
  alias AnticeilChatApi.Features.Users.Permissions.Settings

  def get_discover_colonies(query \\ %{}, caller_id \\ nil) do
    Bootstrap.ensure_tables()

    try do
      Ledger.maybe_sync_expired_boosts_throttled()
    rescue
      _ -> :ok
    end

    hubs =
      case Db.query("""
           SELECT h.*,
               COUNT(DISTINCT m.user_id)::int as members_count
           FROM anticeil_community_hubs h
           LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
           WHERE h.id != 'anticeil'
             AND COALESCE(h.is_public, true) = true
             AND COALESCE(h.visibility, 'public') != 'private'
           GROUP BY h.id
           ORDER BY h.boosts_count DESC, h.created_at ASC
           """) do
        {:ok, rows} when rows != [] -> Enum.map(rows, &map_discover_hub/1)
        _ -> memory_discover_hubs()
      end

    hubs = if hubs == [], do: memory_discover_hubs(), else: hubs
    hubs = apply_filters(hubs, query)
    apply_personalization(hubs, caller_id, query)
  end

  defp memory_discover_hubs do
    State.get(:memory_hubs)
    |> List.wrap()
    |> Enum.filter(
      &(is_map(&1) and &1["id"] != "anticeil" and &1["isPublic"] != false and
          &1["visibility"] != "private")
    )
    |> Enum.map(fn h ->
      Map.merge(h, %{
        "bannerUrl" => h["bannerUrl"],
        "membersCount" => 1,
        "onlineCount" => 1,
        "verified" => false
      })
    end)
  end

  defp map_discover_hub(r) do
    real_count =
      if to_count(r["members_count"]) > 0,
        do: to_count(r["members_count"]),
        else: if(r["owner_id"], do: 1, else: 0)

    tags = parse_json(r["tags"], ["komunitas"])
    emojis = parse_json(r["emojis"], [])

    %{
      "id" => r["id"],
      "name" => r["name"],
      "iconType" => r["icon_type"] || "code",
      "initials" => r["initials"] || String.slice(r["name"] || "SV", 0, 2) |> String.upcase(),
      "description" => r["description"] || "",
      "inviteCode" => r["invite_code"],
      "customInviteVanity" => r["custom_invite_vanity"] || nil,
      "color" => r["color"] || "bg-indigo-600",
      "iconUrl" => r["icon_url"] || nil,
      "bannerUrl" => r["banner_url"] || nil,
      "serverBannerUrl" => r["server_banner_url"] || nil,
      "inviteBackgroundUrl" => r["invite_background_url"] || nil,
      "ownerId" => r["owner_id"] || nil,
      "isPublic" => r["is_public"] != false,
      "visibility" => r["visibility"] || "public",
      "role" => "member",
      "tags" => tags,
      "emojis" => emojis,
      "boostsCount" => to_count(r["boosts_count"]),
      "boostTier" => to_count(r["boost_tier"]),
      "membersCount" => real_count,
      "onlineCount" => real_count,
      "verified" => to_count(r["boost_tier"]) >= 1 or (is_list(tags) and "verified" in tags)
    }
  end

  defp apply_filters(hubs, query) do
    q = query["q"]
    category = query["category"]

    hubs =
      if is_binary(q) and q != "" do
        clean_q = String.downcase(q)

        Enum.filter(hubs, fn h ->
          String.contains?(String.downcase(to_string(h["name"] || "")), clean_q) or
            String.contains?(String.downcase(to_string(h["description"] || "")), clean_q) or
            (is_list(h["tags"]) and
               Enum.any?(h["tags"], &String.contains?(String.downcase(to_string(&1)), clean_q)))
        end)
      else
        hubs
      end

    if category not in [nil, "", "all"] do
      clean_cat = String.downcase(to_string(category))

      Enum.filter(hubs, fn h ->
        (is_list(h["tags"]) and
           Enum.any?(h["tags"], &String.contains?(String.downcase(to_string(&1)), clean_cat))) or
          String.contains?(String.downcase(to_string(h["description"] || "")), clean_cat)
      end)
    else
      hubs
    end
  end

  defp apply_personalization(hubs, caller_id, query) do
    if caller_id not in [nil, "", "default-user"] and query["q"] in [nil, ""] do
      %{privacy: privacy} = Settings.load_user_full_settings(caller_id)

      if privacy.useDataForPersonalization != false do
        preferred_tags =
          case Db.query(
                 """
                 SELECT h.tags FROM anticeil_community_members m
                 JOIN anticeil_community_hubs h ON h.id = m.hub_id
                 WHERE m.user_id = $1
                 """,
                 [caller_id]
               ) do
            {:ok, rows} ->
              rows
              |> Enum.flat_map(fn row -> parse_json(row["tags"], []) end)
              |> Enum.map(&(to_string(&1) |> String.downcase()))
              |> MapSet.new()

            _ ->
              MapSet.new()
          end

        if MapSet.size(preferred_tags) > 0 do
          Enum.sort_by(hubs, fn item ->
            item_tags = if is_list(item["tags"]), do: item["tags"], else: []

            tag_score =
              Enum.reduce(item_tags, 0, fn tag, acc ->
                acc +
                  if MapSet.member?(preferred_tags, String.downcase(to_string(tag))),
                    do: 10,
                    else: 0
              end)

            -(tag_score + to_count(item["boostsCount"]))
          end)
        else
          hubs
        end
      else
        hubs
      end
    else
      hubs
    end
  end

  def get_template(code) do
    Bootstrap.ensure_tables()

    db_template =
      case Db.query("SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1", [code]) do
        {:ok, [r | _]} ->
          %{
            "code" => r["code"],
            "hubId" => r["hub_id"],
            "name" => r["name"],
            "description" => r["description"],
            "creatorName" => r["creator_name"],
            "usageCount" => to_count(r["usage_count"]),
            "blueprint" => parse_json(r["blueprint"], %{}),
            "createdAt" => Time.to_js_iso(r["created_at"]),
            "updatedAt" => Time.to_js_iso(r["updated_at"])
          }

        _ ->
          nil
      end

    db_template || KvParity.get_template_kv(code)
  end

  def create_or_sync_template(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case assert_manager(caller_id, hub_id) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        template_name = body["name"] || "Server Template"
        template_desc = body["description"] || ""
        code = body["code"] || "tpl-#{String.slice(hub_id, 0, 6)}"
        creator_name = template_creator_name(caller_id)

        blueprint =
          case Db.query(
                 "SELECT id, name, description, category, type FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC",
                 [hub_id]
               ) do
            {:ok, channels} ->
              roles =
                case Db.query(
                       "SELECT id, name, color, permissions, position FROM anticeil_community_roles WHERE hub_id = $1 ORDER BY position ASC",
                       [hub_id]
                     ) do
                  {:ok, role_rows} -> role_rows
                  _ -> []
                end

              %{
                "name" => template_name,
                "description" => template_desc,
                "channels" =>
                  Enum.map(channels, fn c ->
                    %{
                      "name" => c["name"],
                      "description" => c["description"] || "",
                      "category" => c["category"] || "CHANNELS",
                      "type" => c["type"] || "text"
                    }
                  end),
                "roles" =>
                  Enum.map(roles, fn r ->
                    %{
                      "name" => r["name"],
                      "color" => r["color"],
                      "permissions" => parse_json(r["permissions"], []),
                      "position" => r["position"]
                    }
                  end)
              }

            _ ->
              memory_blueprint(hub_id, template_name, template_desc)
          end

        template_settings = %{
          "name" => template_name,
          "description" => template_desc,
          "code" => code,
          "lastSyncedAt" => Time.now_iso()
        }

        case Db.query(
               """
               INSERT INTO anticeil_colony_templates (code, hub_id, name, description, creator_name, blueprint, created_at, updated_at)
               VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
               ON CONFLICT (code) DO UPDATE SET
                  name = EXCLUDED.name,
                  description = EXCLUDED.description,
                  blueprint = EXCLUDED.blueprint,
                  updated_at = NOW()
               """,
               [
                 code,
                 hub_id,
                 template_name,
                 template_desc,
                 creator_name,
                 Jason.encode!(blueprint)
               ]
             ) do
          {:ok, _} ->
            Db.query(
              "UPDATE anticeil_community_hubs SET template_settings = $1, updated_at = NOW() WHERE id = $2",
              [
                Jason.encode!(template_settings),
                hub_id
              ]
            )

            audit(caller_id, hub_id, "TEMPLATE_SYNC", template_name, %{"code" => code})

            {:ok,
             %{
               success: true,
               code: code,
               templateSettings: template_settings,
               blueprint: blueprint
             }}

          _ ->
            KvParity.upsert_template_kv(%{
              "code" => code,
              "hubId" => hub_id,
              "name" => template_name,
              "description" => template_desc,
              "creatorName" => creator_name,
              "usageCount" => 0,
              "blueprint" => blueprint,
              "createdAt" => Time.now_iso(),
              "updatedAt" => Time.now_iso()
            })

            audit(caller_id, hub_id, "TEMPLATE_SYNC", template_name, %{"code" => code})

            {:ok,
             %{
               success: true,
               code: code,
               templateSettings: template_settings,
               blueprint: blueprint
             }}
        end
    end
  end

  def delete_template(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    case assert_manager(caller_id, hub_id) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        case Db.query("DELETE FROM anticeil_colony_templates WHERE hub_id = $1", [hub_id]) do
          {:ok, _} ->
            Db.query(
              "UPDATE anticeil_community_hubs SET template_settings = '{}', updated_at = NOW() WHERE id = $1",
              [
                hub_id
              ]
            )

            audit(caller_id, hub_id, "TEMPLATE_DELETE", hub_id, %{"_targetId" => hub_id})
            {:ok, %{success: true}}

          _ ->
            KvParity.delete_template_kv(hub_id)
            audit(caller_id, hub_id, "TEMPLATE_DELETE", hub_id, %{"_targetId" => hub_id})
            {:ok, %{success: true}}
        end
    end
  end

  defp memory_blueprint(hub_id, template_name, template_desc) do
    channels =
      State.get(:memory_channels)
      |> List.wrap()
      |> Enum.filter(
        &(is_map(&1) and (&1["hubId"] == hub_id or &1["colonyId"] == hub_id) and
            not &1["isDirectMessage"])
      )

    roles = (State.get(:memory_roles) || %{})[hub_id] || []

    %{
      "name" => template_name,
      "description" => template_desc,
      "channels" =>
        Enum.map(channels, fn c ->
          %{
            "name" => c["name"],
            "description" => c["description"] || "",
            "category" => c["category"] || "CHANNELS",
            "type" => c["type"] || "text"
          }
        end),
      "roles" =>
        Enum.map(roles, fn r ->
          %{
            "name" => r["name"],
            "color" => r["color"] || "#6366f1",
            "permissions" => r["permissions"] || [],
            "position" => r["position"] || 0
          }
        end)
    }
  end

  defp assert_manager(caller_id, hub_id) do
    AnticeilChatApi.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
      hub_id,
      caller_id,
      "manage_colony"
    )
  end

  defp template_creator_name(caller_id) do
    case AnticeilChatApi.Features.Community.Engine.Users.get_profile(caller_id) do
      %{"name" => name} when name not in [nil, ""] -> name
      _ -> "Admin"
    end
  end

  defp audit(caller_id, hub_id, action, target_name, details) do
    AnticeilChatApi.Features.Community.Audit.action(
      caller_id,
      hub_id,
      action,
      target_name,
      details
    )
  end

  defp to_count(value) when is_integer(value), do: value
  defp to_count(value) when is_float(value), do: trunc(value)

  defp to_count(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_count(_), do: 0

  defp parse_json(value, fallback) do
    cond do
      is_binary(value) ->
        case Jason.decode(value) do
          {:ok, decoded} -> decoded
          _ -> fallback
        end

      value in [nil] ->
        fallback

      true ->
        value
    end
  end
end
