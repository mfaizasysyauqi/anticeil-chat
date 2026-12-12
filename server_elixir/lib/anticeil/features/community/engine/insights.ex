defmodule AnticeilChatApi.Features.Community.Engine.Insights do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.Bootstrap
  alias AnticeilChatApi.Features.Community.Moderation.Permissions

  def get_insights(caller_id, hub_id, raw_days \\ nil) do
    Bootstrap.ensure_tables()

    permission_block =
      if hub_id not in [nil, "", "anticeil"] do
        case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "view_audit_log") do
          {:ok, _} -> nil
          {:error, error} -> {error.status, error.error, error.message}
        end
      else
        if caller_id in [nil, "", "default-user", "me"] do
          {401, "UNAUTHORIZED", "Autentikasi diperlukan."}
        end
      end

    if permission_block do
      {status, error, message} = permission_block
      {:error, status, %{ok: false, error: error, message: message}}
    else
      days = raw_days |> to_int(30) |> max(7) |> min(90)
      {:ok, compute_insights(hub_id, days)}
    end
  end

  defp compute_insights(hub_id, days) do
    now = DateTime.utc_now()

    daily_activity_map =
      for i <- (days - 1)..0//-1, into: %{} do
        date_str = DateTime.add(now, -i, :day) |> DateTime.to_date() |> Date.to_iso8601()

        {date_str,
         %{"date" => date_str, "messages" => 0, "activeMembers" => 0, "voiceMinutes" => 0}}
      end

    channels =
      case Db.query(
             "SELECT id, name, type, is_announcement FROM anticeil_community_channels WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)",
             [hub_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    total_members =
      case Db.query(
             "SELECT user_id FROM anticeil_community_members WHERE hub_id = $1",
             [hub_id]
           ) do
        {:ok, rows} -> length(rows)
        _ -> 0
      end

    channel_ids = Enum.map(channels, & &1["id"])

    message_rows =
      if channel_ids == [] do
        []
      else
        case Db.query(
               """
               SELECT channel_id, sender_id, created_at
               FROM anticeil_community_messages
               WHERE channel_id = ANY($1)
                 AND created_at >= NOW() - make_interval(days => $2)
               ORDER BY created_at ASC
               """,
               [channel_ids, days]
             ) do
          {:ok, rows} -> rows
          _ -> []
        end
      end

    {channel_map, communicators_set, daily_users_map, hourly_buckets} =
      Enum.reduce(message_rows, {%{}, MapSet.new(), %{}, Enum.map(0..23, fn _ -> 0 end)}, fn m,
                                                                                             {channel_map,
                                                                                              communicators,
                                                                                              daily_users,
                                                                                              hourly} ->
        channel_map = Map.update(channel_map, m["channel_id"], 1, &(&1 + 1))

        communicators =
          if m["sender_id"], do: MapSet.put(communicators, m["sender_id"]), else: communicators

        created = m["created_at"]

        day_key =
          case created do
            %DateTime{} -> DateTime.to_date(created) |> Date.to_iso8601()
            _ -> Time.to_js_iso(created) |> to_string() |> String.slice(0, 10)
          end

        daily_users =
          if Map.has_key?(daily_activity_map, day_key) do
            Map.update(daily_users, day_key, MapSet.new([m["sender_id"]]), fn set ->
              if m["sender_id"], do: MapSet.put(set, m["sender_id"]), else: set
            end)
          else
            daily_users
          end

        hour =
          case created do
            %DateTime{} ->
              created.hour

            _ ->
              Time.parse_ms(created)
              |> then(fn ms ->
                if ms > 0, do: DateTime.from_unix!(ms, :millisecond).hour, else: 0
              end)
          end

        hourly = List.update_at(hourly, hour, &(&1 + 1))
        {channel_map, communicators, daily_users, hourly}
      end)

    daily_activity =
      daily_activity_map
      |> Enum.sort_by(fn {key, _value} -> key end)
      |> Enum.map(fn {day_key, entry} ->
        users = Map.get(daily_users_map, day_key, MapSet.new())
        Map.put(entry, "activeMembers", MapSet.size(users))
      end)

    communicators = MapSet.size(communicators_set)

    channel_breakdown =
      channels
      |> Enum.map(fn ch ->
        %{
          "channelId" => ch["id"],
          "channelName" => ch["name"],
          "channelType" => ch["type"] || "text",
          "messageCount" => Map.get(channel_map, ch["id"], 0)
        }
      end)
      |> Enum.sort_by(& &1["messageCount"], :desc)

    max_hour_val = Enum.max(hourly_buckets)
    max_hour_idx = if max_hour_val > 0, do: Enum.find_index(hourly_buckets, &(&1 == max_hour_val))

    peak_summary =
      if max_hour_idx != nil do
        "#{max_hour_idx |> Integer.to_string() |> String.pad_leading(2, "0")}:00 - #{Integer.to_string(rem(max_hour_idx + 3, 24)) |> String.pad_leading(2, "0")}:00 WIB"
      else
        "Belum ada aktivitas"
      end

    total_ch_msgs = channel_breakdown |> Enum.reduce(0, &(&1["messageCount"] + &2))

    channel_breakdown =
      Enum.map(channel_breakdown, fn c ->
        Map.put(
          c,
          "percent",
          if(total_ch_msgs > 0, do: round(c["messageCount"] / total_ch_msgs * 100), else: 0)
        )
      end)

    announcement_channel_ids =
      channels
      |> Enum.filter(&(&1["is_announcement"] == true or &1["type"] == "announcement"))
      |> Enum.map(& &1["id"])

    announcement_views =
      channel_breakdown
      |> Enum.filter(&(&1["channelId"] in announcement_channel_ids))
      |> Enum.reduce(0, &(&1["messageCount"] + &2))

    retention_pct = if total_members > 0, do: round(communicators / total_members * 100), else: 0

    midpoint = div(length(daily_activity), 2)
    prev_msgs = daily_activity |> Enum.take(midpoint) |> Enum.reduce(0, &(&1["messages"] + &2))
    curr_msgs = daily_activity |> Enum.drop(midpoint) |> Enum.reduce(0, &(&1["messages"] + &2))

    msg_trend =
      cond do
        prev_msgs > 0 ->
          delta = round((curr_msgs - prev_msgs) / prev_msgs * 100)
          "#{if delta >= 0, do: "+", else: ""}#{delta}%"

        curr_msgs > 0 ->
          "+100%"

        true ->
          "0%"
      end

    %{
      "hubId" => hub_id,
      "timeRangeDays" => days,
      "overview" => %{
        "totalMembers" => total_members,
        "communicators" => communicators,
        "communicatorsTrend" => msg_trend,
        "memberRetention" => "#{retention_pct}%",
        "memberRetentionTrend" => msg_trend,
        "welcomeCompletion" =>
          if(total_members > 0, do: "#{min(100, retention_pct)}%", else: "0%"),
        "welcomeCompletionTrend" => "0%",
        "announcementViews" => announcement_views,
        "announcementViewsTrend" => "0%",
        "engagementScore" =>
          if(total_members > 0, do: min(100, round(communicators / total_members * 100)), else: 0)
      },
      "dailyActivity" => daily_activity,
      "hourlyDistribution" =>
        hourly_buckets
        |> Enum.with_index()
        |> Enum.map(fn {count, hour} ->
          %{"hour" => hour, "hourLabel" => "#{hour}:00", "count" => count}
        end),
      "channelBreakdown" => Enum.take(channel_breakdown, 8),
      "peakHoursSummary" => peak_summary
    }
  end

  defp to_int(nil, default), do: default
  defp to_int(value, _default) when is_integer(value), do: value
  defp to_int(value, _default) when is_float(value), do: trunc(value)

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default
end
