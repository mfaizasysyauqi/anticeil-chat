defmodule Anticeil.Features.Community.Engine.EmojisStickers.Stickers do
  alias Anticeil.Features.Community.Engine.EmojisStickers.Support

  def get_hub_stickers(hub_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    db_stickers =
      case Anticeil.Core.Db.query(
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
                "tags" => Support.parse_json(r["tags"], []),
                "createdAt" => Anticeil.Core.Time.to_js_iso(r["created_at"])
              }
            end)

          if mapped != [], do: mapped, else: nil

        _ ->
          nil
      end

    db_stickers ||
      (Anticeil.Features.Community.Runtime.State.get(:memory_stickers) || %{})[hub_id] ||
      []
  end

  def create_hub_sticker(caller_id, hub_id, body) do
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
        url = body["url"]

        tags =
          if is_list(body["tags"]),
            do: body["tags"],
            else: if(is_list(body[:tags]), do: body[:tags], else: [])

        id = "stk_#{System.system_time(:millisecond)}_#{Support.random_suffix()}"

        if name && url do
          Anticeil.Core.Db.query(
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
          "createdAt" => Anticeil.Core.Time.now_iso()
        }

        if hub_id not in [nil, ""] and name not in [nil, ""] do
          Anticeil.Features.Community.Runtime.State.update(:memory_stickers, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}
            Map.update(existing, hub_id, [sticker], &[sticker | &1])
          end)

          Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
            "stickers",
            Anticeil.Features.Community.Runtime.State.get(:memory_stickers)
          )

          Anticeil.Features.Community.Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "STICKER_CREATED",
            targetName: name,
            targetId: id
          })
        end

        {:ok, Map.put(sticker, "success", true)}
    end
  end

  def update_hub_sticker(caller_id, hub_id, sticker_id, body) do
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
          if Map.has_key?(body, "name"),
            do: body["name"] |> to_string() |> String.trim() |> String.slice(0, 32),
            else: nil

        if clean_name != nil and clean_name == "" do
          {:error, 400, %{message: "Nama stiker tidak boleh kosong"}}
        else
          tags = if is_list(body["tags"]), do: body["tags"], else: nil

          Anticeil.Core.Db.query(
            """
            UPDATE anticeil_community_server_stickers
            SET name = COALESCE($1, name),
                tags = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE tags END
            WHERE id = $3
            """,
            [clean_name, if(tags, do: Jason.encode!(tags), else: nil), sticker_id]
          )

          Anticeil.Features.Community.Runtime.State.update(:memory_stickers, fn existing ->
            existing = if is_map(existing), do: existing, else: %{}

            Map.update(existing, hub_id, [], fn list ->
              Enum.map(list, fn sticker ->
                if is_map(sticker) and sticker["id"] == sticker_id do
                  sticker
                  |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
                  |> then(&if(tags, do: Map.put(&1, "tags", tags), else: &1))
                else
                  sticker
                end
              end)
            end)
          end)

          Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
            "stickers",
            Anticeil.Features.Community.Runtime.State.get(:memory_stickers)
          )

          payload =
            %{"id" => sticker_id, "hubId" => hub_id}
            |> then(&if(clean_name, do: Map.put(&1, "name", clean_name), else: &1))
            |> then(&if(tags, do: Map.put(&1, "tags", tags), else: &1))

          Anticeil.Features.Community.Audit.record_colony_audit_log(%{
            hubId: hub_id,
            action: "STICKER_UPDATED",
            targetName: clean_name || sticker_id,
            targetId: sticker_id
          })

          Anticeil.Realtime.emit_global("COMMUNITY_STICKER_UPDATED", payload)
          {:ok, Map.put(payload, "success", true)}
        end
    end
  end

  def delete_hub_sticker(caller_id, param_hub_id, sticker_id) do
    Anticeil.Features.Community.Engine.Bootstrap.ensure_tables()

    found =
      case Anticeil.Core.Db.query(
             "SELECT hub_id, name FROM anticeil_community_server_stickers WHERE id = $1 LIMIT 1",
             [
               sticker_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_hub_id = param_hub_id || (found && found["hub_id"])
    sticker_name = (found && found["name"]) || sticker_id

    with :ok <- Support.authorize_hub_or_auth(caller_id, resolved_hub_id) do
      Anticeil.Core.Db.query("DELETE FROM anticeil_community_server_stickers WHERE id = $1", [
        sticker_id
      ])

      Anticeil.Features.Community.Runtime.State.update(:memory_stickers, fn existing ->
        Map.new(existing || %{}, fn {hid, list} ->
          {hid, Enum.reject(list, &(is_map(&1) and &1["id"] == sticker_id))}
        end)
      end)

      Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(
        "stickers",
        Anticeil.Features.Community.Runtime.State.get(:memory_stickers)
      )

      if resolved_hub_id do
        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: resolved_hub_id,
          action: "STICKER_DELETED",
          targetName: sticker_name,
          targetId: sticker_id
        })
      end

      Anticeil.Realtime.emit_global("COMMUNITY_STICKER_DELETED", %{"stickerId" => sticker_id})
      {:ok, %{success: true, id: sticker_id}}
    end
  end
end
