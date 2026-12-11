defmodule AnticeilChatApi.Features.Community.Webhooks do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Community.Audit

  def format_webhook_record(row, extras \\ %{}) do
    id = fetch(row, :id, :id)
    token = fetch(row, :token, :token)

    base = %{
      id: id,
      colonyId: fetch(row, :colony_id, :colonyId)
    }

    base =
      if extras[:colonyName],
        do: Map.put(base, :colonyName, extras[:colonyName]),
        else: base

    base =
      if Map.has_key?(extras, :colonyIcon),
        do: Map.put(base, :colonyIcon, extras[:colonyIcon]),
        else: base

    channel_id = fetch(row, :channel_id, :channelId)

    base
    |> Map.put(:channelId, channel_id)
    |> Map.put(
      :channelName,
      extras[:channelName] || fetch(row, :channel_name, :channelName) ||
        get_channel_name(channel_id, "general")
    )
    |> Map.put(:name, fetch(row, :name, :name) || "Captain Hook")
    |> Map.put(:avatarUrl, fetch(row, :avatar_url, :avatarUrl))
    |> Map.put(:token, token)
    |> Map.put(:url, "/api/v1/webhooks/#{id}/#{token}")
    |> Map.put(
      :enabled,
      case fetch(row, :enabled, :enabled) do
        nil -> true
        value -> value in [true, "true", "t", 1]
      end
    )
    |> Map.put(:deliveryCount, to_int(fetch(row, :delivery_count, :deliveryCount)))
    |> Map.put(:lastUsedAt, fetch(row, :last_used_at, :lastUsedAt))
    |> Map.put(:createdBy, fetch(row, :created_by, :createdBy) || "me")
    |> Map.put(:createdAt, Time.to_js_iso(fetch(row, :created_at, :createdAt)) || Time.now_iso())
    |> Map.put(
      :updatedAt,
      Time.to_js_iso(fetch(row, :updated_at, :updatedAt)) ||
        Time.to_js_iso(fetch(row, :created_at, :createdAt)) || Time.now_iso()
    )
  end

  def sync_webhook_kv(webhook) do
    key = "colony_webhooks_#{webhook.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []

    next =
      [webhook | Enum.reject(safe, fn w -> is_map(w) and get_field(w, :id) == webhook.id end)]

    Kv.set(key, next)
    Kv.set("colony_webhook_by_id_#{webhook.id}", webhook)
    webhook
  end

  def list_colony_webhooks(colony_id) do
    db_rows =
      case Db.query(
             """
             SELECT w.*, c.name AS channel_name
             FROM anticeil_colony_webhooks w
             LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
             WHERE w.colony_id = $1
             ORDER BY w.created_at DESC
             """,
             [colony_id]
           ) do
        {:ok, rows} when rows != [] -> Enum.map(rows, &format_webhook_record/1)
        _ -> nil
      end

    db_rows ||
      case Kv.get("colony_webhooks_#{colony_id}", []) do
        list when is_list(list) ->
          Enum.map(list, fn w ->
            format_webhook_record(w, %{
              channelName:
                get_channel_name(
                  get_field(w, :channelId),
                  get_field(w, :channelName) || "general"
                )
            })
          end)

        _ ->
          []
      end
  end

  def list_my_webhooks(user_id) do
    if user_id in [nil, "", "default-user"] do
      []
    else
      db_rows =
        case Db.query(
               """
               SELECT w.*, c.name AS channel_name, h.name AS colony_name, h.icon_url AS colony_icon
               FROM anticeil_colony_webhooks w
               LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
               LEFT JOIN anticeil_community_hubs h ON h.id = w.colony_id
               WHERE w.created_by = $1
               ORDER BY w.created_at DESC
               """,
               [user_id]
             ) do
          {:ok, rows} when rows != [] ->
            Enum.map(rows, fn r ->
              format_webhook_record(r, %{
                colonyName: r["colony_name"] || "Colony",
                colonyIcon: r["colony_icon"] || nil
              })
            end)

          _ ->
            nil
        end

      if db_rows do
        db_rows
      else
        collected =
          Kv.entries()
          |> Enum.flat_map(fn {key, val} ->
            if String.starts_with?(key, "colony_webhooks_") and is_list(val) do
              Enum.flat_map(val, fn w ->
                if is_map(w) and get_field(w, :createdBy) == user_id do
                  colony_id = get_field(w, :colonyId)
                  colony_meta = get_colony_meta(colony_id)

                  [
                    format_webhook_record(w, %{
                      colonyName: colony_meta.name,
                      colonyIcon: colony_meta.icon,
                      channelName:
                        get_channel_name(
                          get_field(w, :channelId),
                          get_field(w, :channelName) || "general"
                        )
                    })
                  ]
                else
                  []
                end
              end)
            else
              []
            end
          end)

        Enum.sort_by(collected, & &1.createdAt, :desc)
      end
    end
  end

  def find_webhook_record(colony_id, webhook_id) do
    db_row =
      case Db.query(
             """
             SELECT w.*, c.name AS channel_name
             FROM anticeil_colony_webhooks w
             LEFT JOIN anticeil_community_channels c ON c.id = w.channel_id
             WHERE w.id = $1 AND w.colony_id = $2 LIMIT 1
             """,
             [webhook_id, colony_id]
           ) do
        {:ok, [row | _]} -> format_webhook_record(row)
        _ -> nil
      end

    db_row ||
      case Kv.get("colony_webhooks_#{colony_id}", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and get_field(&1, :id) == webhook_id)) do
            nil -> nil
            hit -> format_webhook_record(hit)
          end

        _ ->
          nil
      end
  end

  def create_colony_webhook(params) do
    webhook_id = "wh_#{System.system_time(:millisecond)}_#{random_hex(3)}"
    token = "tok_#{random_hex(20)}"
    clean_name = (params[:name] && String.trim(to_string(params[:name]))) || "Captain Hook"
    now_iso = Time.now_iso()

    Db.query(
      """
      INSERT INTO anticeil_colony_webhooks
      (id, colony_id, channel_id, name, avatar_url, token, enabled, delivery_count, created_by, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, true, 0, $7, NOW(), NOW())
      """,
      [
        webhook_id,
        params.colonyId,
        params.channelId,
        clean_name,
        params[:avatarUrl] || nil,
        token,
        params[:userId] || "me"
      ]
    )

    webhook =
      format_webhook_record(
        %{
          "id" => webhook_id,
          "colonyId" => params.colonyId,
          "channelId" => params.channelId,
          "name" => clean_name,
          "avatarUrl" => params[:avatarUrl] || nil,
          "token" => token,
          "enabled" => true,
          "deliveryCount" => 0,
          "lastUsedAt" => nil,
          "createdBy" => params[:userId] || "me",
          "createdAt" => now_iso,
          "updatedAt" => now_iso
        },
        %{channelName: get_channel_name(params.channelId, "general")}
      )

    sync_webhook_kv(webhook)

    record_audit(params.colonyId, "WEBHOOK_CREATE", params[:actorName] || "Admin", clean_name, %{
      "webhookId" => webhook_id,
      "channelId" => params.channelId
    })

    webhook
  end

  def update_colony_webhook(params) do
    existing = find_webhook_record(params.colonyId, params.webhookId)

    if is_nil(existing) do
      nil
    else
      updates = params[:updates] || %{}
      next_name = name_update(existing, updates)
      next_channel_id = updates[:channelId] || existing.channelId

      next_avatar =
        if Map.has_key?(updates, :avatarUrl), do: updates[:avatarUrl], else: existing.avatarUrl

      next_enabled =
        if is_boolean(updates[:enabled]), do: updates[:enabled], else: existing.enabled

      now_iso = Time.now_iso()

      Db.query(
        """
        UPDATE anticeil_colony_webhooks
        SET name = $1, channel_id = $2, avatar_url = $3, enabled = $4, updated_at = NOW()
        WHERE id = $5 AND colony_id = $6
        """,
        [
          next_name,
          next_channel_id,
          next_avatar || nil,
          next_enabled,
          params.webhookId,
          params.colonyId
        ]
      )

      updated =
        format_webhook_record(
          %{
            "id" => existing.id,
            "colonyId" => existing.colonyId,
            "colonyName" => existing[:colonyName],
            "channelId" => next_channel_id,
            "channelName" => get_channel_name(next_channel_id, existing.channelName),
            "name" => next_name,
            "avatarUrl" => next_avatar,
            "token" => existing.token,
            "enabled" => next_enabled,
            "deliveryCount" => existing.deliveryCount,
            "lastUsedAt" => existing.lastUsedAt,
            "createdBy" => existing.createdBy,
            "createdAt" => existing.createdAt,
            "updatedAt" => now_iso
          },
          %{channelName: get_channel_name(next_channel_id, existing.channelName)}
        )

      sync_webhook_kv(updated)

      record_audit(params.colonyId, "WEBHOOK_UPDATE", params[:actorName] || "Admin", next_name, %{
        "webhookId" => params.webhookId,
        "channelId" => next_channel_id,
        "enabled" => next_enabled
      })

      updated
    end
  end

  def regenerate_webhook_token(params) do
    existing = find_webhook_record(params.colonyId, params.webhookId)

    if is_nil(existing) do
      nil
    else
      next_token = "tok_#{random_hex(20)}"
      now_iso = Time.now_iso()

      Db.query(
        "UPDATE anticeil_colony_webhooks SET token = $1, updated_at = NOW() WHERE id = $2 AND colony_id = $3",
        [
          next_token,
          params.webhookId,
          params.colonyId
        ]
      )

      updated =
        existing
        |> Map.put(:token, next_token)
        |> Map.put(:updatedAt, now_iso)
        |> then(fn record ->
          %{
            record
            | url: "/api/v1/webhooks/#{record.id}/#{next_token}"
          }
        end)

      sync_webhook_kv(updated)

      record_audit(
        params.colonyId,
        "WEBHOOK_TOKEN_REGENERATED",
        params[:actorName] || "Admin",
        existing.name,
        %{"webhookId" => params.webhookId}
      )

      updated
    end
  end

  def delete_colony_webhook(params) do
    Db.query("DELETE FROM anticeil_colony_webhooks WHERE id = $1 AND colony_id = $2", [
      params.webhookId,
      params.colonyId
    ])

    key = "colony_webhooks_#{params.colonyId}"
    list = Kv.get(key, [])
    safe = if is_list(list), do: list, else: []

    Kv.set(
      key,
      Enum.reject(safe, fn w -> is_map(w) and get_field(w, :id) == params.webhookId end)
    )

    Kv.set("colony_webhook_by_id_#{params.webhookId}", nil)

    Db.query("DELETE FROM anticeil_key_value WHERE key = $1", [
      "colony_webhook_by_id_#{params.webhookId}"
    ])

    record_audit(
      params.colonyId,
      "WEBHOOK_DELETE",
      params[:actorName] || "Admin",
      params.webhookId
    )

    %{success: true, id: params.webhookId}
  end

  def prepare_public_webhook_ingest(webhook_id, token, body) do
    webhook =
      case Db.query("SELECT * FROM anticeil_colony_webhooks WHERE id = $1 LIMIT 1", [webhook_id]) do
        {:ok, [row | _]} -> format_webhook_record(row)
        _ -> nil
      end

    webhook =
      webhook ||
        case Kv.get("colony_webhook_by_id_#{webhook_id}", nil) do
          %{} = kv_hook -> format_webhook_record(kv_hook)
          _ -> nil
        end

    cond do
      is_nil(webhook) or webhook.token != token ->
        {:error, 404, %{error: "Webhook tidak ditemukan atau token tidak valid."}}

      webhook.enabled == false ->
        {:error, 403,
         %{
           error: "WEBHOOK_DISABLED",
           message:
             "Webhook ini sedang dijeda. Aktifkan kembali di pengaturan Integrasi untuk menerima payload."
         }}

      true ->
        %{content: content, attachments: attachments} =
          AnticeilChatApi.Features.Community.Usecases.BuildEmbedAttachmentsAndText.build(body)

        if content == "" and attachments == [] do
          {:error, 400, %{error: "content, embeds, or attachments required"}}
        else
          next_count = to_int(webhook.deliveryCount) + 1
          now_iso = Time.now_iso()

          Db.query(
            "UPDATE anticeil_colony_webhooks SET delivery_count = COALESCE(delivery_count, 0) + 1, last_used_at = NOW(), updated_at = NOW() WHERE id = $1",
            [webhook.id]
          )

          updated =
            format_webhook_record(%{
              "id" => webhook.id,
              "colonyId" => webhook.colonyId,
              "channelId" => webhook.channelId,
              "channelName" => webhook.channelName,
              "name" => webhook.name,
              "avatarUrl" => webhook.avatarUrl,
              "token" => webhook.token,
              "enabled" => webhook.enabled,
              "deliveryCount" => next_count,
              "lastUsedAt" => now_iso,
              "createdBy" => webhook.createdBy,
              "createdAt" => webhook.createdAt,
              "updatedAt" => now_iso
            })

          sync_webhook_kv(updated)

          bot_name =
            (body["username"] || body["botName"] || updated.name)
            |> to_string()
            |> String.trim()

          bot_avatar = body["avatar_url"] || body["botAvatar"] || updated.avatarUrl || nil

          forward_body =
            body
            |> Map.put("channelId", updated.channelId)
            |> Map.put("hubId", updated.colonyId)
            |> Map.put("botName", bot_name)
            |> Map.put("botAvatar", bot_avatar)
            |> Map.put("content", content)
            |> Map.put("attachments", attachments)

          {:ok, %{webhook: updated, forwardBody: forward_body}}
        end
    end
  end

  def get_channel_name(channel_id, fallback \\ "general") do
    from_db =
      case Db.query("SELECT name FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
             channel_id
           ]) do
        {:ok, [%{"name" => name} | _]} -> name
        _ -> nil
      end

    from_db ||
      case Kv.get("colony_channels_kv", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and to_string(&1["id"]) == to_string(channel_id))) do
            nil -> fallback
            channel -> channel["name"] || fallback
          end

        _ ->
          fallback
      end
  end

  def get_colony_meta(colony_id) do
    from_db =
      case Db.query("SELECT name, icon_url FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
             colony_id
           ]) do
        {:ok, [row | _]} -> %{name: row["name"] || "Colony", icon: row["icon_url"]}
        _ -> nil
      end

    from_db ||
      case Kv.get("colony_hubs_kv", []) do
        list when is_list(list) ->
          case Enum.find(list, &(is_map(&1) and to_string(&1["id"]) == to_string(colony_id))) do
            nil -> %{name: "Colony", icon: nil}
            hub -> %{name: hub["name"] || "Colony", icon: hub["iconUrl"]}
          end

        _ ->
          %{name: "Colony", icon: nil}
      end
  end

  defp record_audit(colony_id, action, actor_name, target_name, details \\ nil) do
    Audit.record_colony_audit_log(%{
      hubId: colony_id,
      action: action,
      actorName: actor_name,
      targetName: target_name,
      details: details || %{}
    })
  end

  defp name_update(existing, updates) do
    case updates[:name] do
      value when is_binary(value) ->
        if String.trim(value) != "", do: String.trim(value), else: existing.name

      _ ->
        existing.name
    end
  end

  defp fetch(map, snake_key, camel_key) when is_map(map) do
    cond do
      Map.has_key?(map, snake_key) -> map[snake_key]
      Map.has_key?(map, camel_key) -> map[camel_key]
      Map.has_key?(map, to_string(snake_key)) -> map[to_string(snake_key)]
      Map.has_key?(map, to_string(camel_key)) -> map[to_string(camel_key)]
      true -> nil
    end
  end

  defp get_field(map, key), do: fetch(map, key, key)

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

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
