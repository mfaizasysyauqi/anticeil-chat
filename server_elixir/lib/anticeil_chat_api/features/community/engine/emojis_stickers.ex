defmodule AnticeilChatApi.Features.Community.Engine.EmojisStickers do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Billing.Plans
  alias AnticeilChatApi.Features.Community.Audit
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity, State}
  alias AnticeilChatApi.Features.Community.Moderation.Permissions

  def get_hub_emojis(hub_id) do
    Bootstrap.ensure_tables()

    db_emojis =
      case Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = $1 ORDER BY created_at DESC",
             [
               hub_id
             ]
           ) do
        {:ok, rows} when rows != [] ->
          Enum.map(rows, fn r ->
            %{
              "id" => r["id"],
              "hubId" => r["hub_id"],
              "name" => r["name"],
              "code" => r["code"],
              "url" => r["url"],
              "createdAt" => Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    if db_emojis do
      db_emojis
    else
      kv_emojis = Kv.get("colony_emojis_#{hub_id}", [])
      mem = (State.get(:memory_emojis) || %{})[hub_id] || []

      (mem ++ if(is_list(kv_emojis), do: kv_emojis, else: []))
      |> Enum.filter(&is_map/1)
      |> Enum.map(&{&1["id"] || &1["name"], &1})
      |> Map.new()
      |> Map.values()
    end
  end

  def get_usable_emojis(user_id) do
    Bootstrap.ensure_tables()
    plan = Plans.get_effective_user_plan(user_id)
    cross_colony_unlocked = plan != "free"

    hub_rows =
      case Db.query(
             """
             SELECT DISTINCT h.id, h.name
             FROM anticeil_community_hubs h
             LEFT JOIN anticeil_community_members m ON m.hub_id = h.id
             WHERE h.owner_id = $1 OR m.user_id = $1 OR h.id = 'anticeil'
             """,
             [user_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    hub_ids = Enum.map(hub_rows, & &1["id"])
    hub_name_map = Map.new(hub_rows, &{&1["id"], &1["name"]})

    {results, _seen} =
      Enum.reduce(hub_ids, {[], MapSet.new()}, fn hub_id, {results, seen} ->
        kv_list = Kv.get("colony_emojis_#{hub_id}", [])
        mem_list = (State.get(:memory_emojis) || %{})[hub_id] || []

        (mem_list ++ if(is_list(kv_list), do: kv_list, else: []))
        |> Enum.reduce({results, seen}, fn item, {results, seen} ->
          if is_map(item) and (item["id"] || item["name"]) do
            key = item["id"] || "#{item["hubId"]}:#{item["name"]}"

            if MapSet.member?(seen, key) do
              {results, seen}
            else
              entry =
                item
                |> Map.put("hubId", item["hubId"] || hub_id)
                |> Map.put("hubName", hub_name_map[hub_id] || "Colony")

              {results ++ [entry], MapSet.put(seen, key)}
            end
          else
            {results, seen}
          end
        end)
      end)

    db_results =
      case Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = ANY($1) ORDER BY created_at DESC",
             [hub_ids]
           ) do
        {:ok, _rows} -> results
        _ -> results
      end

    %{crossColonyUnlocked: cross_colony_unlocked, plan: plan, emojis: db_results}
  end

  def create_hub_emoji(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        code = body["code"] || if(name, do: ":#{name}:", else: nil)
        url = body["url"]
        id = "emj_#{System.system_time(:millisecond)}_#{random_suffix()}"

        if name && url do
          Db.query(
            "INSERT INTO anticeil_community_server_emojis (id, hub_id, name, code, url, created_at) VALUES ($1, $2, $3, $4, $5, NOW())",
            [id, hub_id, name, code, url]
          )
        end

        emoji = %{
          "id" => id,
          "hubId" => hub_id,
          "name" => name,
          "code" => code,
          "url" => url,
          "createdAt" => Time.now_iso()
        }

        if name && url do
          State.update(:memory_emojis, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [emoji], &[emoji | &1])
          end)

          kv_list = Kv.get("colony_emojis_#{hub_id}", [])
          Kv.set("colony_emojis_#{hub_id}", [emoji | if(is_list(kv_list), do: kv_list, else: [])])
        end

        Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "EMOJI_CREATED",
          targetName: name || code,
          targetId: id,
          details: %{"code" => code}
        })

        {:ok, Map.put(emoji, "success", true)}
    end
  end

  def get_hub_stickers(hub_id) do
    Bootstrap.ensure_tables()

    db_stickers =
      case Db.query(
             "SELECT * FROM anticeil_community_server_stickers WHERE hub_id = $1 ORDER BY created_at DESC",
             [
               hub_id
             ]
           ) do
        {:ok, rows} ->
          mapped =
            Enum.map(rows, fn r ->
              %{
                "id" => r["id"],
                "hubId" => r["hub_id"],
                "name" => r["name"],
                "url" => r["url"],
                "tags" => parse_json(r["tags"], []),
                "createdAt" => Time.to_js_iso(r["created_at"])
              }
            end)

          if mapped != [], do: mapped, else: nil

        _ ->
          nil
      end

    db_stickers || (State.get(:memory_stickers) || %{})[hub_id] || []
  end

  def create_hub_sticker(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        url = body["url"]

        tags =
          if is_list(body["tags"]),
            do: body["tags"],
            else: if(is_list(body[:tags]), do: body[:tags], else: [])

        id = "stk_#{System.system_time(:millisecond)}_#{random_suffix()}"

        if name && url do
          Db.query(
            "INSERT INTO anticeil_community_server_stickers (id, hub_id, name, url, tags, created_at) VALUES ($1, $2, $3, $4, $5, NOW())",
            [id, hub_id, name, url, Jason.encode!(tags)]
          )
        end

        sticker = %{
          "id" => id,
          "hubId" => hub_id,
          "name" => name,
          "url" => url,
          "tags" => tags,
          "createdAt" => Time.now_iso()
        }

        if hub_id not in [nil, ""] and name not in [nil, ""] do
          State.update(:memory_stickers, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [sticker], &[sticker | &1])
          end)

          KvParity.persist_core_store_kv("stickers", State.get(:memory_stickers))

          Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "STICKER_CREATED",
            targetName: name,
            targetId: id
          })
        end

        {:ok, Map.put(sticker, "success", true)}
    end
  end

  defp parse_json(nil, fallback), do: fallback

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback), do: value

  defp random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
