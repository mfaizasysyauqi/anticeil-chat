defmodule Anticeil.Features.Community.Engine.Messages do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Messages, as: ModerationMessages
  alias Anticeil.Features.Media.Retention.Attachments
  alias Anticeil.Features.Users.Permissions.Settings

  def get_messages(caller_id, channel_id, headers \\ %{}, query \\ %{}) do
    Bootstrap.ensure_tables()

    case ModerationMessages.verify_channel_access(caller_id, channel_id) do
      %{ok: false} = access ->
        {:error, access[:status] || 403, %{error: access[:error], message: access[:message]}}

      _ ->
        user_agent = to_string(headers["user-agent"] || "")
        platform_header = to_string(headers["x-anticeil-platform"] || "") |> String.downcase()

        is_ios_client =
          Regex.match?(~r/iPhone|iPad|iPod/i, user_agent) or platform_header == "ios"

        if is_ios_client and caller_id not in [nil, "", "default-user"] and
             not String.starts_with?(channel_id, "dm-") and
             not String.starts_with?(channel_id, "gdm-") do
          hub_id =
            case Db.query(
                   "SELECT hub_id FROM anticeil_community_channels WHERE id = $1 LIMIT 1",
                   [channel_id]
                 ) do
              {:ok, [%{"hub_id" => hub}]} -> hub
              _ -> nil
            end

          if hub_id not in [nil, "", "anticeil"] do
            access_settings =
              case Db.query(
                     "SELECT access_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
                     [hub_id]
                   ) do
                {:ok, [row | _]} ->
                  case parse_json(row["access_settings"], %{}) do
                    %{} = map -> map
                    _ -> %{}
                  end

                _ ->
                  %{}
              end

            if access_settings["ageRestricted"] == true do
              permissions =
                case Settings.get_user_privacy_and_activity_settings(caller_id).permissions do
                  %{} = perms -> perms
                  _ -> %{}
                end

              if permissions.allowAgeRestrictedIos != true do
                {:error, 403,
                 %{
                   error: "AGE_RESTRICTED_IOS_BLOCKED",
                   message:
                     "Akses ke colony terbatas usia (18+) di perangkat iOS dinonaktifkan di pengaturan Izin Pesan Anda."
                 }}
              else
                fetch_messages(caller_id, channel_id, query)
              end
            else
              fetch_messages(caller_id, channel_id, query)
            end
          else
            fetch_messages(caller_id, channel_id, query)
          end
        else
          fetch_messages(caller_id, channel_id, query)
        end
    end
  end

  defp fetch_messages(caller_id, channel_id, query) do
    before =
      case to_string(query["before"] || "") |> String.trim() do
        "" ->
          ""

        raw ->
          case DateTime.from_iso8601(raw) do
            {:ok, _, _} -> raw
            _ -> ""
          end
      end

    limit =
      case Integer.parse(to_string(query["limit"] || "")) do
        {value, _} -> value |> max(20) |> min(200)
        :error -> 200
      end

    db_messages =
      case Db.query(
             fetch_sql(channel_id, caller_id, before, limit),
             fetch_params(channel_id, caller_id, before, limit)
           ) do
        {:ok, rows} ->
          rows |> Enum.map(&map_message_row/1) |> Attachments.enrich_messages_with_retention()

        _ ->
          nil
      end

    case db_messages do
      nil ->
        memory = State.get(:memory_messages) || %{}
        list = if is_map(memory), do: memory[channel_id] || [], else: []

        list =
          if before != "" do
            cutoff = Time.parse_ms(before)

            if cutoff > 0,
              do: Enum.filter(list, &(Time.parse_ms(&1["createdAt"]) < cutoff)),
              else: list
          else
            list
          end

        {:ok, Enum.take(list, -limit)}

      messages ->
        {:ok, messages}
    end
  end

  defp fetch_sql(channel_id, caller_id, before, _limit) do
    where = ["m.channel_id = $1"]
    params = [channel_id]

    {where, params} = maybe_cleared_after(where, params, channel_id, caller_id)

    {where, params} =
      if before != "" do
        {where ++ ["m.created_at < $#{length(params) + 1}"], params ++ [before]}
      else
        {where, params}
      end

    {where, params} =
      if caller_id not in [nil, "", "default-user"] do
        {where ++
           [
             "NOT EXISTS (SELECT 1 FROM anticeil_message_hides mh WHERE mh.message_id = m.id AND mh.user_id = $#{length(params) + 1})"
           ], params ++ [caller_id]}
      else
        {where, params}
      end

    """
    SELECT * FROM (
        SELECT m.* FROM anticeil_community_messages m
        WHERE #{Enum.join(where, " AND ")}
        ORDER BY m.created_at DESC
        LIMIT $#{length(params) + 1}
     ) sub ORDER BY sub.created_at ASC
    """
  end

  defp fetch_params(channel_id, caller_id, before, limit) do
    params = [channel_id]

    {_where, params} = maybe_cleared_after([], params, channel_id, caller_id)

    params =
      if before != "", do: params ++ [DateTime.from_iso8601(before) |> elem(1)], else: params

    params =
      if caller_id not in [nil, "", "default-user"], do: params ++ [caller_id], else: params

    params ++ [limit]
  end

  defp maybe_cleared_after(where, params, channel_id, caller_id) do
    if String.starts_with?(channel_id, "dm-") and caller_id not in [nil, "", "default-user"] do
      case Db.query(
             "SELECT MAX(cleared_at) AS cleared_at FROM anticeil_dm_clears WHERE channel_id = $1 AND user_id = $2",
             [channel_id, caller_id]
           ) do
        {:ok, [%{"cleared_at" => cleared_at} | _]} when not is_nil(cleared_at) ->
          {where ++ ["m.created_at > $#{length(params) + 1}"], params ++ [cleared_at]}

        _ ->
          {where, params}
      end
    else
      {where, params}
    end
  end

  defp map_message_row(r) do
    %{
      "id" => r["id"],
      "channelId" => r["channel_id"],
      "senderId" => r["sender_id"],
      "senderName" => r["sender_name"],
      "senderEmail" => r["sender_email"],
      "senderAvatar" => r["sender_avatar"] || nil,
      "senderRole" => r["sender_role"] || "member",
      "content" => r["content"],
      "createdAt" => Time.to_js_iso(r["created_at"]) || Time.now_iso(),
      "attachments" => parse_json(r["attachments"], []),
      "reactions" => parse_json(r["reactions"], %{}),
      "superReactions" => parse_json(r["super_reactions"], %{}),
      "isPinned" => r["is_pinned"] == true,
      "pinnedAt" => Time.to_js_iso(r["pinned_at"]),
      "pinnedBy" => r["pinned_by"] || nil,
      "replyTo" => parse_json(r["reply_to"], nil),
      "crosspostSource" => parse_json(r["crosspost_source"], nil)
    }
  end

  defp parse_json(nil, fallback), do: fallback

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback), do: value
end
