defmodule AnticeilChatApi.Features.Users.DataExport do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.{State, Users}
  alias AnticeilChatApi.Features.Users.ProfilePayload

  def export_user_data(caller_id) do
    if caller_id in [nil, "", "default-user", "me"] do
      {:error, 401,
       %{
         error: "Unauthorized",
         message: "Silakan login terlebih dahulu untuk mengekspor paket data pribadi."
       }}
    else
      equivalent_ids = Users.resolve_equivalent_user_ids(caller_id)

      full_settings =
        AnticeilChatApi.Features.Users.Permissions.Settings.load_user_full_settings(caller_id)

      profile_payload = ProfilePayload.load_user_profile_payload(caller_id, caller_id)

      account_rows =
        safe_query(
          """
          SELECT u.id, u.status, u.created, ui.email, ui."firstName", ui."lastName", ui."imageUrl"
          FROM "user" u
          LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
          WHERE u.id = ANY($1) LIMIT 1
          """,
          [equivalent_ids]
        )

      member_rows =
        safe_query(
          """
          SELECT m.hub_id, m.role, m.joined_at, h.name AS colony_name, h.visibility, h.is_public
          FROM anticeil_community_members m
          LEFT JOIN anticeil_community_hubs h ON h.id = m.hub_id
          WHERE m.user_id = ANY($1)
          ORDER BY m.joined_at DESC
          """,
          [equivalent_ids]
        )

      friend_rows =
        safe_query(
          """
          SELECT id, user_id, friend_id, friend_name, status, created_at
          FROM anticeil_friends
          WHERE user_id = ANY($1) OR friend_id = ANY($1)
          ORDER BY created_at DESC
          """,
          [equivalent_ids]
        )

      friend_request_rows =
        safe_query(
          """
          SELECT id, sender_id, receiver_id, note, status, created_at
          FROM anticeil_friend_requests
          WHERE sender_id = ANY($1) OR receiver_id = ANY($1)
          ORDER BY created_at DESC LIMIT 500
          """,
          [equivalent_ids]
        )

      message_request_rows =
        safe_query(
          """
          SELECT id, receiver_id, sender_id, sender_name, initial_message, is_spam, mutual_servers, created_at
          FROM anticeil_message_requests
          WHERE sender_id = ANY($1) OR receiver_id = ANY($1)
          ORDER BY created_at DESC LIMIT 500
          """,
          [equivalent_ids]
        )

      blocked_rows =
        safe_query(
          """
          SELECT user_id, blocked_user_id, created_at
          FROM anticeil_blocked_users
          WHERE user_id = ANY($1)
          """,
          [equivalent_ids]
        )

      authored_message_rows =
        safe_query(
          """
          SELECT id, channel_id, sender_id, sender_name, content, attachments, created_at
          FROM anticeil_community_messages
          WHERE sender_id = ANY($1)
          ORDER BY created_at DESC LIMIT 5000
          """,
          [equivalent_ids]
        )

      notification_rows =
        safe_query(
          """
          SELECT id, type, title, summary, actor_id, actor_name, hub_id, channel_id, is_read, created_at
          FROM anticeil_notifications
          WHERE user_id = ANY($1)
          ORDER BY created_at DESC LIMIT 1000
          """,
          [equivalent_ids]
        )

      subscription_rows =
        safe_query(
          """
          SELECT * FROM anticeil_user_subscriptions WHERE user_id = ANY($1) ORDER BY created_at DESC
          """,
          [equivalent_ids]
        )

      transaction_rows =
        safe_query(
          """
          SELECT id, plan_id, description, amount, status, created_at
          FROM anticeil_billing_transactions
          WHERE user_id = ANY($1)
          ORDER BY created_at DESC LIMIT 500
          """,
          [equivalent_ids]
        )

      gift_rows =
        safe_query(
          """
          SELECT id, type, title, sender_user_id, recipient_user_id, status, created_at
          FROM anticeil_gifts
          WHERE sender_user_id = ANY($1) OR recipient_user_id = ANY($1)
          ORDER BY created_at DESC LIMIT 200
          """,
          [equivalent_ids]
        )

      kv_blocked = kv_or_empty("anticeil_blocked_users_#{caller_id}")
      kv_sessions = kv_or_empty("user_sessions_#{caller_id}")
      kv_auth_apps = kv_or_empty("user_authorized_apps_#{caller_id}")
      kv_registered_games = kv_or_empty("registered_games_#{caller_id}")
      kv_overlay_reports = kv_or_empty("overlay_reports_#{caller_id}")

      badges_summary =
        try do
          AnticeilChatApi.Features.Badges.Summary.get_user_badges_summary(caller_id)
        rescue
          _ -> nil
        end

      memory_messages =
        if authored_message_rows == [] do
          memory = State.get(:memory_messages) || %{}
          memory = if is_map(memory), do: memory, else: %{}

          Enum.flat_map(memory, fn {channel_id, list} ->
            if(is_list(list), do: list, else: [])
            |> Enum.filter(&(is_map(&1) and &1["senderId"] in equivalent_ids))
            |> Enum.map(fn m ->
              %{
                "id" => m["id"],
                "channelId" => channel_id,
                "content" => m["content"],
                "attachments" => m["attachments"] || [],
                "createdAt" => m["createdAt"]
              }
            end)
          end)
        else
          []
        end

      account_row = List.first(account_rows)

      export_package = %{
        "schemaVersion" => "1.0",
        "exportedAt" => Time.now_iso(),
        "platform" => "Anticeil",
        "userId" => caller_id,
        "account" =>
          if account_row do
            %{
              "id" => account_row["id"],
              "email" => account_row["email"] || nil,
              "firstName" => account_row["firstName"] || nil,
              "lastName" => account_row["lastName"] || nil,
              "imageUrl" => account_row["imageUrl"] || nil,
              "status" => account_row["status"] || "ACTIVE",
              "createdAt" => Time.to_js_iso(account_row["created"]),
              "presence" => State.resolve_public_presence_status(caller_id, caller_id)
            }
          else
            %{
              "id" => caller_id,
              "presence" => State.resolve_public_presence_status(caller_id, caller_id)
            }
          end,
        "profile" => sanitize_export_record(profile_payload),
        "settings" => %{
          "privacy" => full_settings.privacy,
          "permissions" => full_settings.permissions,
          "activityPrivacy" => full_settings.activityPrivacy,
          "raw" => sanitize_export_record(full_settings.raw)
        },
        "colonies" => member_rows,
        "social" => %{
          "friends" => friend_rows,
          "friendRequests" => friend_request_rows,
          "messageRequests" => message_request_rows,
          "blockedUsers" => if(blocked_rows == [], do: kv_blocked, else: blocked_rows)
        },
        "messages" =>
          if(authored_message_rows == [], do: memory_messages, else: authored_message_rows),
        "notifications" => notification_rows,
        "activityAndBadges" => %{
          "badgesSummary" => sanitize_export_record(badges_summary),
          "liveActivity" => sanitize_export_record(profile_payload["currentActivity"] || nil),
          "registeredGames" => sanitize_export_record(kv_registered_games),
          "overlayReports" => sanitize_export_record(kv_overlay_reports)
        },
        "connectionsAndApps" => %{
          "profileConnections" => sanitize_export_record(profile_payload["connections"] || []),
          "authorizedApps" => sanitize_export_record(kv_auth_apps)
        },
        "sessions" => sanitize_export_record(kv_sessions),
        "billing" => %{
          "subscriptions" => sanitize_export_record(subscription_rows),
          "transactions" => sanitize_export_record(transaction_rows),
          "gifts" => sanitize_export_record(gift_rows)
        }
      }

      date_tag = Date.utc_today() |> Date.to_iso8601()
      filename = "anticeil-data-package-#{caller_id}-#{date_tag}.json"

      {:ok, export_package, filename}
    end
  end

  def sanitize_export_record(item) when is_list(item),
    do: Enum.map(item, &sanitize_export_record/1)

  def sanitize_export_record(item) when is_map(item) and not is_struct(item) do
    Enum.reduce(item, %{}, fn {key, value}, acc ->
      key_string = to_string(key)

      if Regex.match?(~r/token|password|secret|hash|key/i, key_string) and
           not Regex.match?(~r/user_id|id|keybind|hotkey|name|title/i, key_string) do
        acc
      else
        Map.put(acc, key, value)
      end
    end)
  end

  def sanitize_export_record(item), do: item

  defp kv_or_empty(key) do
    case AnticeilChatApi.Core.Kv.get(key, []) do
      value -> value
    end
  end

  defp safe_query(sql, params) do
    case Db.query(sql, params) do
      {:ok, rows} when is_list(rows) -> rows
      _ -> []
    end
  end
end
