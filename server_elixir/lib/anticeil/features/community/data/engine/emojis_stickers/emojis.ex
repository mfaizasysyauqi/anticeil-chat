defmodule Anticeil.Features.Community.Engine.EmojisStickers.Emojis do
  alias Anticeil.Features.Community.Engine.EmojisStickers.Support

  def get_hub_emojis(hub_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    db_emojis =
      case Anticeil.Core.Db.query(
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
              "createdAt" => Anticeil.Core.Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    if db_emojis do
      db_emojis
    else
      kv_emojis = Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", [])
      mem = (Anticeil.Features.Community.Runtime.State.get(:memory_emojis) || %{})[hub_id] || []

      (mem ++ if(is_list(kv_emojis), do: kv_emojis, else: []))
      |> Enum.filter(&is_map/1)
      |> Enum.map(&{&1["id"] || &1["name"], &1})
      |> Map.new()
      |> Map.values()
    end
  end

  def get_usable_emojis(user_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()
    plan = Anticeil.Features.Billing.Plans.get_effective_user_plan(user_id)
    cross_colony_unlocked = plan != "free"

    hub_rows =
      case Anticeil.Core.Db.query(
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
        kv_list = Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", [])

        mem_list =
          (Anticeil.Features.Community.Runtime.State.get(:memory_emojis) || %{})[hub_id] || []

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
      case Anticeil.Core.Db.query(
             "SELECT * FROM anticeil_community_server_emojis WHERE hub_id = ANY($1) ORDER BY created_at DESC",
             [hub_ids]
           ) do
        {:ok, _rows} -> results
        _ -> results
      end

    %{crossColonyUnlocked: cross_colony_unlocked, plan: plan, emojis: db_results}
  end

  def create_hub_emoji(caller_id, hub_id, body) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    case Anticeil.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        name = body["name"]
        code = body["code"] || if(name, do: ":#{name}:", else: nil)
        url = body["url"]
        id = "emj_#{System.system_time(:millisecond)}_#{Support.random_suffix()}"

        if name && url do
          Anticeil.Core.Db.query(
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
          "createdAt" => Anticeil.Core.Time.now_iso()
        }

        if name && url do
          Anticeil.Features.Community.Runtime.State.update(:memory_emojis, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [emoji], &[emoji | &1])
          end)

          kv_list = Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", [])

          Anticeil.Core.Kv.set("colony_emojis_#{hub_id}", [
            emoji | if(is_list(kv_list), do: kv_list, else: [])
          ])
        end

        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "EMOJI_CREATED",
          targetName: name || code,
          targetId: id,
          details: %{"code" => code}
        })

        {:ok, Map.put(emoji, "success", true)}
    end
  end

  def update_hub_emoji(caller_id, hub_id, emoji_id, body) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    case Anticeil.Features.Community.Moderation.Permissions.assert_colony_moderation_permission(
           hub_id,
           caller_id,
           "manage_colony"
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        clean_name =
          body["name"]
          |> to_string()
          |> String.downcase()
          |> String.replace(~r/[^a-z0-9_]/, "")
          |> String.slice(0, 32)

        if clean_name == "" do
          {:error, 400, %{message: "Nama emoji tidak valid"}}
        else
          code = ":#{clean_name}:"

          Anticeil.Core.Db.query(
            "UPDATE anticeil_community_server_emojis SET name = $1, code = $2 WHERE id = $3",
            [
              clean_name,
              code,
              emoji_id
            ]
          )

          Anticeil.Features.Community.Runtime.State.update(:memory_emojis, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(existing, hub_id, [], fn list ->
              Enum.map(list, fn emoji ->
                if is_map(emoji) and emoji["id"] == emoji_id,
                  do: emoji |> Map.put("name", clean_name) |> Map.put("code", code),
                  else: emoji
              end)
            end)
          end)

          kv_emojis = Anticeil.Core.Kv.get("colony_emojis_#{hub_id}", [])

          if is_list(kv_emojis) and kv_emojis != [] do
            Anticeil.Core.Kv.set(
              "colony_emojis_#{hub_id}",
              Enum.map(kv_emojis, fn emoji ->
                if is_map(emoji) and emoji["id"] == emoji_id,
                  do: emoji |> Map.put("name", clean_name) |> Map.put("code", code),
                  else: emoji
              end)
            )
          end

          payload = %{"id" => emoji_id, "hubId" => hub_id, "name" => clean_name, "code" => code}

          Anticeil.Features.Community.Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "EMOJI_UPDATED",
            targetName: clean_name,
            targetId: emoji_id,
            details: %{"code" => code}
          })

          Anticeil.Realtime.emit_global("COMMUNITY_EMOJI_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_emoji(caller_id, param_hub_id, emoji_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    found =
      case Anticeil.Core.Db.query(
             "SELECT hub_id, name FROM anticeil_community_server_emojis WHERE id = $1 LIMIT 1",
             [
               emoji_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_hub_id = param_hub_id || (found && found["hub_id"])
    emoji_name = (found && found["name"]) || emoji_id

    with :ok <- Support.authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Anticeil.Core.Db.query("DELETE FROM anticeil_community_server_emojis WHERE id = $1", [
        emoji_id
      ])

      Anticeil.Features.Community.Runtime.State.update(:memory_emojis, fn existing ->
        Map.new(existing || %{}, fn {hid, list} ->
          {hid, Enum.reject(list, &(is_map(&1) and &1["id"] == emoji_id))}
        end)
      end)

      if resolved_hub_id do
        kv_emojis = Anticeil.Core.Kv.get("colony_emojis_#{resolved_hub_id}", [])

        if is_list(kv_emojis) do
          Anticeil.Core.Kv.set(
            "colony_emojis_#{resolved_hub_id}",
            Enum.reject(kv_emojis, &(is_map(&1) and &1["id"] == emoji_id))
          )
        end

        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "EMOJI_DELETED",
          targetName: emoji_name,
          targetId: emoji_id
        })
      end

      Anticeil.Realtime.emit_global("COMMUNITY_EMOJI_DELETED", %{"emojiId" => emoji_id})
      {:ok, %{success: true, id: emoji_id}}
    end
  end
end
