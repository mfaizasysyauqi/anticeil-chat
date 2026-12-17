defmodule Anticeil.Features.Community.Engine.Notifications do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, Friends, Users}
  alias Anticeil.Features.Community.Notifications.Dispatch
  alias Anticeil.Features.Users.Permissions.Settings

  def list_user_notifications(caller_id) do
    Bootstrap.ensure_tables()
    equivalent_ids = Users.resolve_equivalent_user_ids(caller_id)

    db_items =
      case Db.query(
             "SELECT * FROM anticeil_notifications WHERE user_id = ANY($1) ORDER BY created_at DESC LIMIT 100",
             [equivalent_ids]
           ) do
        {:ok, rows} -> Enum.map(rows, &map_notification/1)
        _ -> nil
      end

    db_items || kv_notifications(equivalent_ids)
  end

  def mark_notification_read(caller_id, notification_id) do
    Bootstrap.ensure_tables()
    equivalent_ids = Users.resolve_equivalent_user_ids(caller_id)

    Db.query(
      "UPDATE anticeil_notifications SET is_read = TRUE WHERE id = $1 AND user_id = ANY($2)",
      [
        notification_id,
        equivalent_ids
      ]
    )

    Enum.each(equivalent_ids, fn uid ->
      key = "community_notifications_#{uid}"
      list = Anticeil.Core.Kv.get(key, [])
      list = if is_list(list), do: list, else: []

      Anticeil.Core.Kv.set(
        key,
        Enum.map(list, fn item ->
          if is_map(item) and item["id"] == notification_id,
            do: Map.put(item, "isRead", true),
            else: item
        end)
      )
    end)

    %{success: true, id: notification_id, isRead: true}
  end

  def mark_all_notifications_read(caller_id) do
    Bootstrap.ensure_tables()
    equivalent_ids = Users.resolve_equivalent_user_ids(caller_id)

    Db.query("UPDATE anticeil_notifications SET is_read = TRUE WHERE user_id = ANY($1)", [
      equivalent_ids
    ])

    Enum.each(equivalent_ids, fn uid ->
      key = "community_notifications_#{uid}"
      list = Anticeil.Core.Kv.get(key, [])
      list = if is_list(list), do: list, else: []

      Anticeil.Core.Kv.set(
        key,
        Enum.map(list, fn item ->
          if is_map(item), do: Map.put(item, "isRead", true), else: item
        end)
      )
    end)

    %{success: true, allRead: true}
  end

  def create_notification(caller_id, body) do
    Bootstrap.ensure_tables()
    actor = Users.get_profile(caller_id)

    raw_targets =
      cond do
        is_list(body["targetUserIds"]) and body["targetUserIds"] != [] -> body["targetUserIds"]
        body["userId"] not in [nil, "", "all"] -> [body["userId"]]
        true -> []
      end
      |> Enum.map(&to_string/1)
      |> Enum.reject(&(&1 in ["", "all"]))
      |> Enum.uniq()

    targets = Enum.filter(raw_targets, &can_notify?(caller_id, &1, body["channelId"]))

    cond do
      caller_id in [nil, "", "default-user"] ->
        {:error, 401, %{error: "UNAUTHORIZED", message: "Autentikasi diperlukan."}}

      raw_targets == [] ->
        {:error, 400,
         %{error: "RECIPIENTS_REQUIRED", message: "Daftar penerima notifikasi wajib diisi."}}

      targets == [] ->
        {:error, 403,
         %{
           error: "RECIPIENTS_NOT_ALLOWED",
           message: "Anda hanya dapat mengirim notifikasi ke pengguna di colony atau percakapan yang sama."
         }}

      true ->
        type = body["type"] || "mention"

        created =
          Dispatch.dispatch_user_notifications(%{
            recipientIds: targets,
            actorId: caller_id,
            actorName: actor["name"],
            actorUsername: actor["username"],
            actorAvatar: actor["avatar"],
            type: type,
            title: body["title"] || "Notifikasi Baru",
            summary: body["summary"] || "",
            channelId: body["channelId"],
            channelName: body["channelName"] || "general",
            colonyId: body["colonyId"] || body["hubId"],
            hubName: body["hubName"],
            messageId: body["messageId"],
            isMention: type == "mention" or body["isMention"] == true,
            isEveryone: body["isEveryone"] == true,
            isRoleMention: body["isRoleMention"] == true,
            messageOwnerId: body["messageOwnerId"]
          })

        {:ok,
         %{
           success: true,
           id: created |> List.first() |> then(&(&1 && &1["id"])) || nil,
           createdCount: length(created),
           items: created
         }}
    end
  end

  defp can_notify?(caller_id, target_id, channel_id) do
    caller = to_string(caller_id || "")
    target = to_string(target_id || "")
    channel = to_string(channel_id || "")

    cond do
      caller == "" or target == "" -> false
      caller == target -> false
      channel == "" -> false
      true ->
        Anticeil.Features.Community.Moderation.Messages.verify_channel_access(caller, channel).ok and
          Anticeil.Features.Community.Moderation.Messages.verify_channel_access(target, channel).ok
    end
  end

  def emit_notification_activity(caller_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, "", "default-user"] do
      {:error, 401, %{error: "Unauthorized"}}
    else
      actor = Users.get_profile(caller_id)
      %{activityPrivacy: activity_privacy} = Settings.load_user_full_settings(caller_id)
      activity_type = body["activityType"]
      colony_id = body["colonyId"] || body["hubId"]
      hub_name = body["hubName"]
      recipient_ids = if is_list(body["recipientIds"]), do: body["recipientIds"], else: []

      if activity_privacy.shareMyActivity == false do
        {:ok,
         %{
           success: true,
           dispatchedCount: 0,
           items: [],
           skippedReason: "shareMyActivity_disabled"
         }}
      else
        cond do
          activity_type == "stream_started" and colony_id not in [nil, ""] ->
            do_stream_activity(
              caller_id,
              actor,
              activity_privacy,
              colony_id,
              hub_name,
              recipient_ids,
              body
            )

          activity_type in ["friend_online", "friend_profile_update", "friend_anniversary"] ->
            do_friend_activity(
              caller_id,
              actor,
              activity_privacy,
              activity_type,
              recipient_ids,
              body
            )

          true ->
            {:error, 400, %{error: "INVALID_ACTIVITY_TYPE"}}
        end
      end
    end
  end

  defp do_stream_activity(
         caller_id,
         actor,
         activity_privacy,
         colony_id,
         hub_name,
         recipient_ids,
         body
       ) do
    explicit_colony = get_in(activity_privacy.colonyPrivacyMap, [colony_id])

    cond do
      activity_privacy.shareWhenStreaming == false ->
        {:ok,
         %{
           success: true,
           dispatchedCount: 0,
           items: [],
           skippedReason: "shareWhenStreaming_disabled"
         }}

      explicit_colony == false or
          (activity_privacy.shareServerScope == "none" and explicit_colony != true) ->
        {:ok,
         %{
           success: true,
           dispatchedCount: 0,
           items: [],
           skippedReason: "colony_activity_disabled"
         }}

      true ->
        hub_name =
          hub_name || Anticeil.Features.Community.Runtime.get_colony_meta(colony_id).name

        recipient_ids =
          if recipient_ids == [] do
            scope = activity_privacy.shareServerScope || "all"
            max_members = if scope == "small", do: 200, else: 9_007_199_254_740_991

            member_ids =
              case Db.query(
                     "SELECT user_id FROM anticeil_community_members WHERE hub_id = $1 LIMIT 500",
                     [
                       colony_id
                     ]
                   ) do
                {:ok, rows} -> Enum.map(rows, &to_string(&1["user_id"]))
                _ -> []
              end

            member_ids =
              if explicit_colony == true or length(member_ids) <= max_members,
                do: member_ids,
                else: []

            friends = Friends.resolve_accepted_friend_ids(caller_id)
            (member_ids ++ friends) |> Enum.uniq()
          else
            recipient_ids
          end

        title = body["title"] || "Siaran Langsung di #{hub_name}"

        summary =
          body["summary"] ||
            "#{actor["name"]} mulai berbagi layar di ##{body["channelName"] || "Voice"}"

        dispatch_activity(
          caller_id,
          actor,
          "stream_started",
          title,
          summary,
          colony_id,
          hub_name,
          recipient_ids,
          body
        )
    end
  end

  defp do_friend_activity(caller_id, actor, activity_privacy, activity_type, recipient_ids, body) do
    if activity_type == "friend_online" and activity_privacy.shareWhenOnline == false do
      {:ok,
       %{success: true, dispatchedCount: 0, items: [], skippedReason: "shareWhenOnline_disabled"}}
    else
      recipient_ids =
        if recipient_ids == [],
          do: Friends.resolve_accepted_friend_ids(caller_id),
          else: recipient_ids

      {title, summary} =
        case activity_type do
          "friend_online" ->
            {body["title"] || "#{actor["name"]} Online",
             body["summary"] || "Teman Anda #{actor["name"]} baru saja online."}

          "friend_profile_update" ->
            {body["title"] || "Pembaruan Profil #{actor["name"]}",
             body["summary"] || "#{actor["name"]} baru saja memperbarui profilnya."}

          _ ->
            {body["title"] || "Hari Jadi Pertemanan",
             body["summary"] || "Anda dan #{actor["name"]} merayakan hari jadi pertemanan!"}
        end

      dispatch_activity(
        caller_id,
        actor,
        activity_type,
        title,
        summary,
        body["colonyId"] || body["hubId"],
        body["hubName"],
        recipient_ids,
        body
      )
    end
  end

  defp dispatch_activity(
         caller_id,
         actor,
         activity_type,
         title,
         summary,
         colony_id,
         hub_name,
         recipient_ids,
         body
       ) do
    items =
      Dispatch.dispatch_user_notifications(%{
        recipientIds: recipient_ids,
        actorId: caller_id,
        actorName: actor["name"],
        actorAvatar: actor["avatar"],
        type: activity_type,
        title: title,
        summary: summary,
        colonyId: colony_id,
        hubName: hub_name,
        channelId: body["channelId"],
        channelName: body["channelName"]
      })

    {:ok, %{success: true, dispatchedCount: length(items), items: items}}
  end

  defp kv_notifications(equivalent_ids) do
    equivalent_ids
    |> Enum.flat_map(fn uid ->
      case Anticeil.Core.Kv.get("community_notifications_#{uid}", []) do
        list when is_list(list) -> list
        _ -> []
      end
    end)
    |> Enum.uniq_by(&(is_map(&1) && &1["id"]))
    |> Enum.take(100)
  end

  defp map_notification(r) do
    %{
      "id" => r["id"],
      "actorId" => r["actor_id"],
      "actorName" => r["actor_name"] || "Anggota",
      "actorUsername" => r["actor_username"],
      "actorAvatar" => r["actor_avatar"],
      "type" => r["type"] || "mention",
      "title" => r["title"],
      "summary" => r["summary"],
      "channelId" => r["channel_id"],
      "channelName" => r["channel_name"] || "general",
      "colonyId" => r["hub_id"],
      "hubId" => r["hub_id"],
      "hubName" => r["hub_name"],
      "messageId" => r["message_id"],
      "isRead" => r["is_read"] == true,
      "createdAt" => Time.to_js_iso(r["created_at"]),
      "targetUserId" => r["user_id"],
      "targetUserIds" => parse_target_ids(r["target_user_ids"], r["user_id"])
    }
  end

  defp parse_target_ids(nil, user_id), do: if(user_id, do: [user_id], else: [])

  defp parse_target_ids(value, user_id) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, list} when is_list(list) and list != [] -> list
      _ -> if(user_id, do: [user_id], else: [])
    end
  end

  defp parse_target_ids(value, _user_id) when is_list(value), do: value
  defp parse_target_ids(_, user_id), do: if(user_id, do: [user_id], else: [])
end
