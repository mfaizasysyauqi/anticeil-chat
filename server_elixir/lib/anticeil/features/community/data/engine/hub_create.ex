defmodule Anticeil.Features.Community.Engine.HubCreate do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, Hubs, SystemMessages}
  alias Anticeil.Features.Community.Runtime.State

  def create_hub(caller_id, body) do
    Bootstrap.ensure_tables()
    platform_id = State.resolve_platform_id(nil, body, %{}, %{})
    name = body["name"]

    if name in [nil, ""] do
      {:error, 400, %{message: "Nama server wajib diisi"}}
    else
      case recent_duplicate(caller_id, name, body["idempotencyKey"]) do
        nil -> do_create_hub(caller_id, body, platform_id)
        hub_id -> {:ok, 201, existing_hub_response(hub_id)}
      end
    end
  end

  defp recent_duplicate(caller_id, name, idempotency_key) do
    keyed_hub =
      case idempotency_key do
        key when is_binary(key) and key != "" ->
          case Anticeil.Core.Kv.get("colony_create_#{caller_id}_#{key}", nil) do
            %{"hubId" => hub_id} -> hub_id
            _ -> nil
          end

        _ ->
          nil
      end

    keyed_hub ||
      case Db.query(
             """
             SELECT id FROM anticeil_community_hubs
             WHERE owner_id = $1 AND lower(name) = lower($2)
               AND created_at > NOW() - INTERVAL '2 minutes'
             ORDER BY created_at DESC LIMIT 1
             """,
             [caller_id, name]
           ) do
        {:ok, [%{"id" => hub_id} | _]} -> hub_id
        _ -> nil
      end
  end

  defp existing_hub_response(hub_id) do
    hub =
      case Db.query("SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [hub_id]) do
        {:ok, [row | _]} -> Hubs.format_hub_summary(row, 1, "owner")
        _ -> %{"id" => hub_id}
      end

    channel =
      case Db.query(
             "SELECT * FROM anticeil_community_channels WHERE hub_id = $1 ORDER BY created_at ASC LIMIT 1",
             [hub_id]
           ) do
        {:ok, [row | _]} ->
          %{
            "id" => row["id"],
            "name" => row["name"],
            "hubId" => hub_id,
            "type" => row["type"] || "text"
          }

        _ ->
          nil
      end

    hub
    |> Map.put("defaultChannel", channel)
    |> Map.put("alreadyExists", true)
  end

  defp do_create_hub(caller_id, body, platform_id) do
    name = body["name"]
    description = body["description"] || ""
    color = body["color"] || "bg-indigo-600"
    icon = body["icon"] || "code"
    icon_url = body["iconUrl"] || nil
    tags = if is_list(body["tags"]), do: body["tags"], else: []
    emojis = if is_list(body["emojis"]), do: body["emojis"], else: []

    id = "hub_#{System.system_time(:millisecond)}_#{random_suffix()}"
    initials = String.slice(name || "SV", 0, 2) |> String.upcase()
    invite_code = State.generate_unique_invite_code()

    is_public =
      cond do
        body["isPublic"] != nil -> body["isPublic"] == true
        body["visibility"] == "public" -> true
        true -> false
      end

    hub = %{
      "id" => id,
      "name" => name,
      "description" => description,
      "iconType" => icon,
      "initials" => initials,
      "inviteCode" => invite_code,
      "color" => color,
      "iconUrl" => icon_url,
      "role" => "owner",
      "ownerId" => caller_id,
      "isPublic" => is_public,
      "visibility" => if(is_public, do: "public", else: "private"),
      "tags" => if(tags != [], do: tags, else: ["komunitas"]),
      "emojis" =>
        if(emojis != [], do: emojis, else: [%{"id" => "1", "name" => "rocket", "char" => "🚀"}]),
      "boostsCount" => 0,
      "boostTier" => 0,
      "platformId" => platform_id
    }

    default_channel_id = "ch-#{base36_now()}-general"

    default_channel = %{
      "id" => default_channel_id,
      "name" => "general",
      "description" => "Saluran obrolan umum untuk server #{name}",
      "category" => "CHANNELS",
      "hubId" => id,
      "type" => "text",
      "isDirectMessage" => false,
      "platformId" => platform_id
    }

    initial_engagement =
      Hubs.normalize_engagement_settings(
        Map.merge(
          if(is_map(body["engagementSettings"]), do: body["engagementSettings"], else: %{}),
          %{
            "systemChannelId" =>
              (is_map(body["engagementSettings"]) && body["engagementSettings"]["systemChannelId"]) ||
                default_channel_id
          }
        )
      )

    hub = Map.put(hub, "engagementSettings", initial_engagement)

    default_voice_id = "ch-#{base36_now()}-voice"

    default_voice_channel = %{
      "id" => default_voice_id,
      "name" => "General",
      "description" => "Saluran suara & video untuk server #{name}",
      "category" => "CHANNELS",
      "hubId" => id,
      "type" => "voice",
      "isDirectMessage" => false,
      "platformId" => platform_id
    }

    Db.query(
      """
      INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, icon_url, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id, owner_id, is_public, visibility, engagement_settings)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      """,
      [
        hub["id"],
        hub["name"],
        hub["description"],
        hub["iconType"],
        hub["initials"],
        hub["iconUrl"],
        hub["inviteCode"],
        hub["color"],
        Jason.encode!(hub["tags"]),
        Jason.encode!(hub["emojis"]),
        0,
        0,
        platform_id,
        caller_id,
        is_public,
        hub["visibility"],
        Jason.encode!(initial_engagement)
      ]
    )

    for channel <- [default_channel, default_voice_channel] do
      Db.query(
        "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
        [
          channel["id"],
          channel["name"],
          channel["description"],
          channel["category"],
          channel["hubId"],
          false,
          platform_id,
          channel["type"],
          false
        ]
      )
    end

    Db.query(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING",
      ["#{id}_#{caller_id}", id, caller_id, "owner", "Pemilik", platform_id]
    )

    State.update(:memory_hubs, &(&1 ++ [hub]))
    State.update(:memory_hub_members, &Map.put(&1, id, %{caller_id => "owner"}))
    State.update(:memory_channels, &(&1 ++ [default_channel, default_voice_channel]))

    Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
      "hubs",
      State.get(:memory_hubs)
    )

    Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
      "channels",
      State.get(:memory_channels)
    )

    Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
      "members",
      State.get(:memory_hub_members)
    )

    SystemMessages.dispatch_colony_system_message(%{
      hub: hub,
      kind: "tips",
      actorId: caller_id,
      actorName: hub["name"],
      explicitChannelId: default_channel["id"]
    })

    Audit.action(caller_id, id, "HUB_CREATED", name, %{"_targetId" => id})

    if is_public do
      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_COLONY_DISCOVER_UPDATED", %{
        "colony" => hub
      })
    end

    case body["idempotencyKey"] do
      key when is_binary(key) and key != "" ->
        Anticeil.Core.Kv.set("colony_create_#{caller_id}_#{key}", %{"hubId" => id})

      _ ->
        :ok
    end

    {:ok, 201, Map.put(hub, "defaultChannel", default_channel)}
  end

  def use_template(caller_id, code, body) do
    Bootstrap.ensure_tables()
    new_server_name = body["name"] || "Server Baru"
    platform_id = State.resolve_platform_id(nil, body, %{}, %{})
    initials = String.slice(new_server_name, 0, 2) |> String.upcase()
    invite_code = State.generate_unique_invite_code()

    case Db.query("SELECT * FROM anticeil_colony_templates WHERE code = $1 LIMIT 1", [code]) do
      {:ok, [template | _]} ->
        blueprint = parse_json(template["blueprint"], %{})
        new_hub_id = "hub_#{System.system_time(:millisecond)}_#{random_suffix()}"

        Db.query(
          """
          INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier, platform_id)
          VALUES ($1, $2, $3, 'code', $4, $5, 'bg-emerald-600', '["komunitas","template"]', '[]', 0, 0, $6)
          """,
          [
            new_hub_id,
            new_server_name,
            template["description"] || "",
            initials,
            invite_code,
            platform_id
          ]
        )

        Db.query(
          "INSERT INTO anticeil_community_members (id, hub_id, user_id, role, role_label, platform_id) VALUES ($1, $2, $3, 'owner', 'Pemilik', $4)",
          [
            "mem_#{System.system_time(:millisecond)}_#{random_suffix()}",
            new_hub_id,
            caller_id,
            platform_id
          ]
        )

        blueprint_channels =
          case blueprint["channels"] do
            list when is_list(list) and list != [] -> list
            _ -> [%{"name" => "general", "category" => "CHANNELS", "type" => "text"}]
          end

        created_channels =
          blueprint_channels
          |> Enum.with_index()
          |> Enum.map(fn {channel, index} ->
            channel_id = "ch_#{System.system_time(:millisecond)}_#{index}_#{random_suffix()}"

            Db.query(
              "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, type, platform_id) VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7)",
              [
                channel_id,
                channel["name"],
                channel["description"] || "",
                channel["category"] || "CHANNELS",
                new_hub_id,
                channel["type"] || "text",
                platform_id
              ]
            )

            %{
              "id" => channel_id,
              "name" => channel["name"],
              "description" => channel["description"] || "",
              "category" => channel["category"] || "CHANNELS",
              "hubId" => new_hub_id,
              "type" => channel["type"] || "text"
            }
          end)

        Db.query(
          "UPDATE anticeil_colony_templates SET usage_count = usage_count + 1 WHERE code = $1",
          [code]
        )

        new_hub = %{
          "id" => new_hub_id,
          "name" => new_server_name,
          "description" => template["description"] || "",
          "initials" => initials,
          "inviteCode" => invite_code,
          "color" => "bg-emerald-600",
          "role" => "owner",
          "channels" => created_channels
        }

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_CREATED", new_hub)
        {:ok, 201, new_hub}

      _ ->
        case Anticeil.Features.Community.Engine.KvParity.get_template_kv(code) do
          nil ->
            {:error, 404, %{message: "Template tidak ditemukan"}}

          kv_template ->
            new_hub_id = "hub_#{System.system_time(:millisecond)}_#{random_suffix()}"
            blueprint = kv_template["blueprint"] || %{"channels" => []}

            created_channels =
              case blueprint["channels"] do
                list when is_list(list) and list != [] -> list
                _ -> [%{"name" => "general", "category" => "CHANNELS", "type" => "text"}]
              end
              |> Enum.with_index()
              |> Enum.map(fn {channel, index} ->
                %{
                  "id" => "ch_#{System.system_time(:millisecond)}_#{index}_#{random_suffix()}",
                  "name" => channel["name"],
                  "description" => channel["description"] || "",
                  "category" => channel["category"] || "CHANNELS",
                  "hubId" => new_hub_id,
                  "colonyId" => new_hub_id,
                  "type" => channel["type"] || "text",
                  "isDirectMessage" => false
                }
              end)

            new_hub = %{
              "id" => new_hub_id,
              "name" => new_server_name,
              "description" => kv_template["description"] || "",
              "initials" => initials,
              "inviteCode" => invite_code,
              "color" => "bg-emerald-600",
              "ownerId" => caller_id,
              "role" => "owner",
              "channels" => created_channels
            }

            State.update(:memory_hubs, &(&1 ++ [new_hub]))
            State.update(:memory_channels, &(&1 ++ created_channels))

            State.update(:memory_hub_members, fn existing ->
              members = Map.get(existing, new_hub_id, %{})
              Map.put(existing, new_hub_id, Map.put(members, caller_id, "owner"))
            end)

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "hubs",
              State.get(:memory_hubs)
            )

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "channels",
              State.get(:memory_channels)
            )

            Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
              "members",
              State.get(:memory_hub_members)
            )

            Anticeil.Features.Community.Engine.KvParity.upsert_template_kv(
              Map.put(kv_template, "usageCount", to_int(kv_template["usageCount"]) + 1)
            )

            Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_CREATED", new_hub)
            {:ok, 201, new_hub}
        end
    end
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback

  defp base36_now, do: System.system_time(:millisecond) |> Integer.to_string(36)

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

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
