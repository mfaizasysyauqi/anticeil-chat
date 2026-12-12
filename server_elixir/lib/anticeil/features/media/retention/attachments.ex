defmodule Anticeil.Features.Media.Retention.Attachments do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Media.{Constants, Storage}
  alias Anticeil.Features.Media.Retention.State

  def get_media_retention_info(s3_key) do
    if s3_key in [nil, ""] do
      nil
    else
      try do
        State.ensure_media_retention_table()

        case Db.query("SELECT * FROM anticeil_media_objects WHERE s3_key = $1 LIMIT 1", [s3_key]) do
          {:ok, [row | _]} ->
            pause_maps = State.get_active_pause_maps()

            paused_now =
              if row["scope"] == "colony" do
                row["colony_id"] != nil and
                  MapSet.member?(pause_maps.boostedColonies, to_string(row["colony_id"]))
              else
                row["owner_id"] != nil and
                  MapSet.member?(pause_maps.activePersonalUsers, to_string(row["owner_id"]))
              end

            meta = Anticeil.Features.Media.AttachmentMeta.compute_attachment_meta(row, paused_now)

            %{
              s3Key: s3_key,
              deletedAt: Time.to_js_iso(row["deleted_at"]),
              expiredAt: Time.to_js_iso(row["expired_at"]),
              retentionPaused: meta["retentionPaused"],
              expiresAt: meta["expiresAt"]
            }

          _ ->
            nil
        end
      rescue
        _ -> nil
      end
    end
  end

  def register_media_retention(params) do
    s3_key = params[:s3Key]

    if s3_key in [nil, ""] do
      nil
    else
      State.ensure_media_retention_table()

      colony_id = params[:colonyId]

      scope =
        if params[:scope] == "colony" and colony_id not in [nil, ""] and colony_id != "anticeil",
          do: "colony",
          else: "personal"

      pause_maps = State.get_active_pause_maps()

      paused =
        if scope == "colony" do
          colony_id != nil and MapSet.member?(pause_maps.boostedColonies, to_string(colony_id))
        else
          params[:ownerId] != nil and
            MapSet.member?(pause_maps.activePersonalUsers, to_string(params[:ownerId]))
        end

      sql = """
      INSERT INTO anticeil_media_objects
        (s3_key, scope, owner_id, colony_id, channel_id, message_id, mime_type, size_bytes, remaining_ttl_seconds, is_paused, last_ticked_at, created_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
      ON CONFLICT (s3_key) DO UPDATE SET
        scope = CASE WHEN anticeil_media_objects.colony_id IS NULL AND EXCLUDED.colony_id IS NOT NULL THEN EXCLUDED.scope ELSE anticeil_media_objects.scope END,
        owner_id = COALESCE(anticeil_media_objects.owner_id, EXCLUDED.owner_id),
        colony_id = COALESCE(anticeil_media_objects.colony_id, EXCLUDED.colony_id),
        channel_id = COALESCE(anticeil_media_objects.channel_id, EXCLUDED.channel_id),
        message_id = COALESCE(anticeil_media_objects.message_id, EXCLUDED.message_id),
        is_paused = EXCLUDED.is_paused
      RETURNING *
      """

      params_list = [
        s3_key,
        scope,
        params[:ownerId] || nil,
        if(scope == "colony", do: colony_id || nil, else: nil),
        params[:channelId] || nil,
        params[:messageId] || nil,
        params[:mimeType] || nil,
        to_number(params[:sizeBytes] || 0),
        Constants.media_retention_seconds(),
        paused
      ]

      case Db.query(sql, params_list) do
        {:ok, [row | _]} ->
          Anticeil.Features.Media.AttachmentMeta.compute_attachment_meta(row, paused)

        _ ->
          %{"retentionPaused" => paused, "expiresAt" => nil, "expired" => false}
      end
    end
  end

  def register_message_media_attachments(params) do
    attachments = if is_list(params[:attachments]), do: params[:attachments], else: []
    if attachments == [], do: attachments, else: do_register_attachments(params, attachments)
  end

  defp do_register_attachments(params, attachments) do
    channel_id = to_string(params[:channelId] || "")
    hub_id = params[:hubId]

    is_dm =
      hub_id in [nil, ""] or hub_id == "anticeil" or String.starts_with?(channel_id, "dm-") or
        String.starts_with?(channel_id, "gdm-")

    scope = if is_dm, do: "personal", else: "colony"

    Enum.map(attachments, fn att ->
      cond do
        not is_map(att) or
            not MapSet.member?(Constants.chat_media_types(), to_string(att["type"] || "")) ->
          att

        true ->
          s3_key = att["s3Key"] || Storage.extract_s3_key_from_media_ref(att["url"])

          if s3_key in [nil, ""] do
            att
          else
            try do
              meta =
                register_media_retention(%{
                  s3Key: s3_key,
                  scope: scope,
                  ownerId: params[:senderId] || nil,
                  colonyId: if(scope == "colony", do: hub_id || nil, else: nil),
                  channelId: params[:channelId],
                  messageId: params[:messageId]
                })

              att
              |> Map.put("s3Key", s3_key)
              |> Map.merge(meta || %{})
            rescue
              _ -> Map.put(att, "s3Key", s3_key)
            end
          end
      end
    end)
  end

  def enrich_messages_with_retention(messages) do
    if not is_list(messages) or messages == [] do
      messages
    else
      keys =
        messages
        |> Enum.flat_map(fn message -> get_attachments(message) end)
        |> Enum.reduce(MapSet.new(), fn att, acc ->
          if is_map(att) and
               MapSet.member?(Constants.chat_media_types(), to_string(att["type"] || "")) do
            key = att["s3Key"] || Storage.extract_s3_key_from_media_ref(att["url"])
            if key, do: MapSet.put(acc, key), else: acc
          else
            acc
          end
        end)

      if MapSet.size(keys) == 0 do
        messages
      else
        try do
          State.ensure_media_retention_table()

          rows =
            case Db.query("SELECT * FROM anticeil_media_objects WHERE s3_key = ANY($1::text[])", [
                   MapSet.to_list(keys)
                 ]) do
              {:ok, rows} -> rows
              _ -> []
            end

          pause_maps = State.get_active_pause_maps()
          row_map = Map.new(rows, fn row -> {row["s3_key"], row} end)

          Enum.map(messages, fn message ->
            attachments = get_attachments(message)

            if attachments == [] do
              message
            else
              enriched =
                Enum.map(attachments, fn att ->
                  cond do
                    not is_map(att) or
                        not MapSet.member?(
                          Constants.chat_media_types(),
                          to_string(att["type"] || "")
                        ) ->
                      att

                    true ->
                      key = att["s3Key"] || Storage.extract_s3_key_from_media_ref(att["url"])

                      cond do
                        key in [nil, ""] ->
                          att

                        not Map.has_key?(row_map, key) ->
                          Map.put(att, "s3Key", key)

                        true ->
                          row = row_map[key]

                          paused_now =
                            if row["scope"] == "colony" do
                              row["colony_id"] != nil and
                                MapSet.member?(
                                  pause_maps.boostedColonies,
                                  to_string(row["colony_id"])
                                )
                            else
                              row["owner_id"] != nil and
                                MapSet.member?(
                                  pause_maps.activePersonalUsers,
                                  to_string(row["owner_id"])
                                )
                            end

                          att
                          |> Map.put("s3Key", key)
                          |> Map.merge(
                            Anticeil.Features.Media.AttachmentMeta.compute_attachment_meta(
                              row,
                              paused_now
                            )
                          )
                      end
                  end
                end)

              put_attachments(message, enriched)
            end
          end)
        rescue
          _ -> messages
        end
      end
    end
  end

  def mark_message_attachments_expired(s3_key, expired_iso) do
    encoded_key = URI.encode_www_form(s3_key)

    ["anticeil_community_messages", "anticeil_community_thread_messages"]
    |> Enum.each(fn table ->
      rows =
        case Db.query(
               "SELECT id, attachments FROM #{table} WHERE attachments LIKE $1 OR attachments LIKE $2",
               ["%#{s3_key}%", "%#{encoded_key}%"]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end

      Enum.each(rows, fn row ->
        list =
          case row["attachments"] do
            value when is_binary(value) ->
              case Jason.decode(value) do
                {:ok, decoded} -> decoded
                _ -> []
              end

            value when is_list(value) ->
              value

            _ ->
              []
          end

        if is_list(list) do
          {next, changed} =
            Enum.map_reduce(list, false, fn att, changed ->
              key =
                if is_map(att) do
                  att["s3Key"] || Storage.extract_s3_key_from_media_ref(att["url"])
                end

              if key == s3_key do
                {att
                 |> Map.put("s3Key", s3_key)
                 |> Map.put("retentionPaused", false)
                 |> Map.put("expiresAt", nil)
                 |> Map.put("expired", true)
                 |> Map.put("expiredAt", expired_iso), true}
              else
                {att, changed}
              end
            end)

          if changed do
            Db.query("UPDATE #{table} SET attachments = $1::jsonb WHERE id = $2", [
              Jason.encode!(next),
              row["id"]
            ])
          end
        end
      end)
    end)
  end

  def sync_media_pause_states(filter \\ %{}) do
    try do
      State.ensure_media_retention_table()
      pause_maps = State.get_active_pause_maps()

      if filter[:userId] do
        Db.query(
          """
          UPDATE anticeil_media_objects
          SET remaining_ttl_seconds = CASE
                WHEN is_paused = FALSE THEN GREATEST(0, remaining_ttl_seconds - GREATEST(0, EXTRACT(EPOCH FROM (NOW() - last_ticked_at))::bigint))
                ELSE remaining_ttl_seconds
              END,
              is_paused = $1,
              last_ticked_at = NOW()
          WHERE scope = 'personal' AND owner_id = $2 AND deleted_at IS NULL
          """,
          [MapSet.member?(pause_maps.activePersonalUsers, filter[:userId]), filter[:userId]]
        )
      end

      if filter[:colonyId] do
        Db.query(
          """
          UPDATE anticeil_media_objects
          SET remaining_ttl_seconds = CASE
                WHEN is_paused = FALSE THEN GREATEST(0, remaining_ttl_seconds - GREATEST(0, EXTRACT(EPOCH FROM (NOW() - last_ticked_at))::bigint))
                ELSE remaining_ttl_seconds
              END,
              is_paused = $1,
              last_ticked_at = NOW()
          WHERE scope = 'colony' AND colony_id = $2 AND deleted_at IS NULL
          """,
          [MapSet.member?(pause_maps.boostedColonies, filter[:colonyId]), filter[:colonyId]]
        )
      end
    rescue
      _ -> :ok
    end
  end

  defp get_attachments(message) when is_map(message) do
    case message["attachments"] || message[:attachments] do
      list when is_list(list) -> list
      _ -> []
    end
  end

  defp get_attachments(_), do: []

  defp put_attachments(message, attachments) when is_map(message) do
    cond do
      Map.has_key?(message, "attachments") -> Map.put(message, "attachments", attachments)
      Map.has_key?(message, :attachments) -> Map.put(message, :attachments, attachments)
      true -> Map.put(message, "attachments", attachments)
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0
end
