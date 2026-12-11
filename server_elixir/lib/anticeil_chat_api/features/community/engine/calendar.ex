defmodule AnticeilChatApi.Features.Community.Engine.Calendar do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity}
  alias AnticeilChatApi.Features.Community.Moderation.Messages

  def get_events(caller_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      db_events =
        case Db.query(
               """
               SELECT DISTINCT e.* FROM anticeil_calendar_events e
               LEFT JOIN anticeil_community_members m ON m.hub_id = e.hub_id AND m.user_id = $1
               WHERE e.user_id = $1 OR e.hub_id = 'anticeil' OR m.user_id = $1
               ORDER BY e.start_time ASC
               """,
               [caller_id]
             ) do
          {:ok, rows} -> Enum.map(rows, &map_event/1)
          _ -> nil
        end

      case db_events do
        nil ->
          kv_all = KvParity.list_collection_kv("colony_calendar_kv")

          {:ok,
           Enum.filter(kv_all, fn e ->
             is_map(e) and (e["userId"] == caller_id or e["hubId"] == "anticeil")
           end)}

        events ->
          {:ok, events}
      end
    end
  end

  def create_event(caller_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      title = body["title"]
      start_time = body["startTime"]

      if title in [nil, ""] or start_time in [nil, ""] do
        {:error, 400, %{message: "Title and startTime required"}}
      else
        channel_id = body["channelId"]

        access_block =
          if channel_id not in [nil, ""] do
            case Messages.verify_channel_access(caller_id, channel_id) do
              %{ok: false} = access -> {access[:status] || 403, access[:error], access[:message]}
              _ -> nil
            end
          end

        if access_block do
          {status, error, message} = access_block
          {:error, status, %{error: error, message: message}}
        else
          event = %{
            "id" => "cal_ev_#{System.system_time(:millisecond)}_#{random_suffix()}",
            "userId" => caller_id,
            "hubId" => body["hubId"] || "anticeil",
            "hubName" => body["hubName"] || "Anticeil",
            "channelId" => channel_id,
            "channelName" => body["channelName"],
            "title" => title,
            "description" => body["description"] || "",
            "type" => body["type"] || "meeting",
            "startTime" => start_time,
            "endTime" => body["endTime"] || nil,
            "status" => "scheduled",
            "createdAt" => Time.now_iso()
          }

          Db.query(
            "INSERT INTO anticeil_calendar_events (id, user_id, hub_id, hub_name, channel_id, channel_name, title, description, type, start_time, end_time, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)",
            [
              event["id"],
              caller_id,
              event["hubId"],
              event["hubName"],
              channel_id,
              event["channelName"],
              title,
              event["description"],
              event["type"],
              to_db_time(start_time),
              to_db_time(event["endTime"]),
              "scheduled"
            ]
          )

          KvParity.upsert_collection_kv("colony_calendar_kv", event)
          {:ok, event}
        end
      end
    end
  end

  def update_event(caller_id, event_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      Db.query(
        """
        UPDATE anticeil_calendar_events
        SET title = COALESCE($1, title),
            description = COALESCE($2, description),
            type = COALESCE($3, type),
            start_time = COALESCE($4, start_time),
            end_time = COALESCE($5, end_time),
            status = COALESCE($6, status),
            channel_id = COALESCE($7, channel_id),
            channel_name = COALESCE($8, channel_name),
            hub_id = COALESCE($9, hub_id),
            hub_name = COALESCE($10, hub_name)
        WHERE id = $11 AND user_id = $12
        """,
        [
          body["title"],
          body["description"],
          body["type"],
          to_db_time(body["startTime"]),
          to_db_time(body["endTime"]),
          body["status"],
          body["channelId"],
          body["channelName"],
          body["hubId"],
          body["hubName"],
          event_id,
          caller_id
        ]
      )

      KvParity.upsert_collection_kv(
        "colony_calendar_kv",
        %{"id" => event_id}
        |> then(&if(body["title"], do: Map.put(&1, "title", body["title"]), else: &1))
        |> then(
          &if(Map.has_key?(body, "description"),
            do: Map.put(&1, "description", body["description"]),
            else: &1
          )
        )
        |> then(&if(body["type"], do: Map.put(&1, "type", body["type"]), else: &1))
        |> then(&if(body["startTime"], do: Map.put(&1, "startTime", body["startTime"]), else: &1))
        |> then(
          &if(Map.has_key?(body, "endTime"),
            do: Map.put(&1, "endTime", body["endTime"]),
            else: &1
          )
        )
        |> then(&if(body["status"], do: Map.put(&1, "status", body["status"]), else: &1))
        |> then(&if(body["channelId"], do: Map.put(&1, "channelId", body["channelId"]), else: &1))
        |> then(
          &if(body["channelName"], do: Map.put(&1, "channelName", body["channelName"]), else: &1)
        )
        |> then(&if(body["hubId"], do: Map.put(&1, "hubId", body["hubId"]), else: &1))
        |> then(&if(body["hubName"], do: Map.put(&1, "hubName", body["hubName"]), else: &1))
      )

      {:ok, %{success: true, id: event_id}}
    end
  end

  def delete_event(caller_id, event_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      Db.query("DELETE FROM anticeil_calendar_events WHERE id = $1 AND user_id = $2", [
        event_id,
        caller_id
      ])

      KvParity.delete_collection_kv("colony_calendar_kv", event_id)
      {:ok, %{success: true, id: event_id}}
    end
  end

  defp map_event(r) do
    %{
      "id" => r["id"],
      "hubId" => r["hub_id"],
      "hubName" => r["hub_name"],
      "channelId" => r["channel_id"],
      "channelName" => r["channel_name"],
      "title" => r["title"],
      "description" => r["description"],
      "type" => r["type"],
      "startTime" => Time.to_js_iso(r["start_time"]),
      "endTime" => Time.to_js_iso(r["end_time"]),
      "status" => r["status"],
      "createdAt" => Time.to_js_iso(r["created_at"])
    }
  end

  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end
end
