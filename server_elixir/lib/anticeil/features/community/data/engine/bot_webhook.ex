defmodule Anticeil.Features.Community.Engine.BotWebhook do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.{Crosspost, Webhooks}
  alias Anticeil.Features.Community.Engine.{Bootstrap}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  def ingest(caller_id, query, body, headers \\ %{}) do
    Bootstrap.ensure_tables()
    body = if is_map(body), do: body, else: %{}

    webhook_token =
      (body["token"] || headers["x-webhook-token"] || query["token"] || "")
      |> to_string()
      |> String.trim()

    prep =
      if webhook_token != "" and body["webhookId"] not in [nil, ""] do
        Webhooks.prepare_public_webhook_ingest(to_string(body["webhookId"]), webhook_token, body)
      end

    {body, authorized} =
      case prep do
        {:ok, %{forwardBody: forward}} -> {forward, true}
        _ -> {body, false}
      end

    authorized =
      authorized or
        (caller_id not in [nil, ""] and
           match?(
             {:ok, _},
             Permissions.assert_colony_moderation_permission(
               to_string(query["hubId"] || body["hubId"] || "anticeil"),
               caller_id,
               "manage_messages"
             )
           ))

    if not authorized do
      {:error, 401,
       %{
         success: false,
         error: "WEBHOOK_AUTH_REQUIRED",
         message: "Endpoint webhook bot memerlukan token webhook valid atau hak admin Colony."
       }}
    else
      content =
        if is_binary(body["content"]),
          do: String.trim(body["content"]),
          else:
            if(body["message"] not in [nil, ""],
              do: String.trim(to_string(body["message"])),
              else: ""
            )

      attachments = if is_list(body["attachments"]), do: body["attachments"], else: []

      if content == "" and attachments == [] do
        {:error, 400,
         %{
           success: false,
           message: "Pesan kosong: harus menyertakan \"content\" teks atau \"attachments\".",
           documentation:
             "Kirim POST JSON ke /api/v1/community/webhook atau /api/v1/messages/webhook",
           examplePayload: %{
             content: "Halo dari Activepieces automation! 🎉",
             channel: "general",
             botName: "Anticeil Bot",
             botAvatar: "https://api.dicebear.com/7.x/bottts/svg?seed=AnticeilBot"
           }
         }}
      else
        publish(caller_id, query, body, headers, content, attachments)
      end
    end
  end

  defp publish(_caller_id, query, body, headers, content, attachments) do
    platform_id = State.resolve_platform_id(nil, body, query, headers)

    query_channel_id = query["channelId"]
    query_hub_id = query["hubId"]

    raw_target_id =
      if query_channel_id not in [nil, ""] and
           (body["channelId"] in [nil, ""] or body["channelId"] == "general"),
         do: query_channel_id,
         else: body["channelId"] || query_channel_id

    raw_target_name =
      if body["channel"] not in [nil, "", "general"],
        do: body["channel"],
        else: query["channel"] || body["channel"] || raw_target_id

    hub_id =
      if query_hub_id not in [nil, ""] and
           (body["hubId"] in [nil, ""] or body["hubId"] == "anticeil"),
         do: query_hub_id,
         else: body["hubId"] || query_hub_id || "anticeil"

    target = resolve_target(raw_target_id, raw_target_name, hub_id, platform_id)

    channel_id = target["id"]

    bot_name =
      (body["botName"] || body["senderName"] || "Anticeil Bot") |> to_string() |> String.trim()

    clean_bot_slug =
      bot_name
      |> String.downcase()
      |> String.replace(~r/[^a-z0-9\-_]/, "-")
      |> String.slice(0, 30)
      |> then(&if(&1 == "", do: "automasi", else: &1))

    bot_id = "bot-#{clean_bot_slug}"
    msg_id = "msg-bot-#{System.system_time(:millisecond)}-#{random_suffix()}"
    now_iso = Time.now_iso()

    message = %{
      "id" => msg_id,
      "channelId" => channel_id,
      "senderId" => bot_id,
      "senderName" => bot_name,
      "senderEmail" => body["senderEmail"] || "#{clean_bot_slug}@anticeil.internal",
      "senderAvatar" => body["botAvatar"] || body["senderAvatar"] || nil,
      "senderRole" => "bot",
      "content" => content,
      "createdAt" => now_iso,
      "attachments" => attachments,
      "reactions" => %{},
      "replyTo" => body["replyTo"] || nil
    }

    Db.query(
      """
      INSERT INTO anticeil_community_messages
        (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      """,
      [
        message["id"],
        message["channelId"],
        message["senderId"],
        message["senderName"],
        message["senderEmail"],
        message["senderAvatar"],
        message["senderRole"],
        message["content"],
        Jason.encode!(message["attachments"]),
        Jason.encode!(message["reactions"]),
        Time.parse_ms(now_iso) |> DateTime.from_unix!(:millisecond),
        if(message["replyTo"], do: Jason.encode!(message["replyTo"]), else: nil)
      ]
    )

    State.update(:memory_messages, fn existing ->
      existing = if is_map(existing), do: existing, else: %{}
      Map.update(existing, channel_id, [message], &(&1 ++ [message]))
    end)

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHAT_MESSAGE", message)

    Crosspost.deliver_followed_channel_crossposts(%{
      sourceChannelId: channel_id,
      sourceMessage: message
    })

    {:ok, 201,
     %{
       success: true,
       channel: %{
         id: target["id"],
         name: target["name"],
         hubId: target["hubId"] || target["hub_id"] || "anticeil"
       },
       message: message
     }}
  end

  defp resolve_target(raw_target_id, raw_target_name, hub_id, platform_id) do
    by_id =
      if raw_target_id not in [nil, ""] do
        case Db.query("SELECT * FROM anticeil_community_channels WHERE id = $1 LIMIT 1", [
               raw_target_id
             ]) do
          {:ok, [row | _]} -> row
          _ -> nil
        end
      end

    target = by_id || resolve_by_name(raw_target_id, raw_target_name, hub_id)

    clean_target =
      (raw_target_name || raw_target_id || "")
      |> to_string()
      |> String.replace(~r/^#/, "")
      |> String.downcase()
      |> String.trim()

    target =
      target ||
        Enum.find(State.get(:memory_channels) || [], fn channel ->
          is_map(channel) and
            ((raw_target_id not in [nil, ""] and channel["id"] == raw_target_id) or
               (clean_target != "" and
                  String.downcase(to_string(channel["name"] || "")) == clean_target))
        end)

    target || create_channel(raw_target_name || raw_target_id, hub_id, platform_id)
  end

  defp resolve_by_name(raw_target_id, raw_target_name, hub_id) do
    clean_name =
      (raw_target_name || raw_target_id || "")
      |> to_string()
      |> String.replace(~r/^#/, "")
      |> String.downcase()
      |> String.trim()
      |> String.replace(~r/[^a-z0-9\-_]/, "-")

    raw_clean_name =
      (raw_target_name || raw_target_id || "")
      |> to_string()
      |> String.replace(~r/^#/, "")
      |> String.downcase()
      |> String.trim()

    with_hub =
      if hub_id not in [nil, ""] do
        case Db.query(
               "SELECT * FROM anticeil_community_channels WHERE hub_id = $1 AND (LOWER(name) = $2 OR LOWER(name) = $3 OR id = $4) LIMIT 1",
               [hub_id, clean_name, raw_clean_name, raw_target_id || ""]
             ) do
          {:ok, [row | _]} -> row
          _ -> nil
        end
      end

    with_hub ||
      case Db.query(
             "SELECT * FROM anticeil_community_channels WHERE LOWER(name) = $1 OR LOWER(name) = $2 OR id = $3 LIMIT 1",
             [clean_name, raw_clean_name, raw_target_id || ""]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end
  end

  defp create_channel(raw_name, hub_id, platform_id) do
    clean_name =
      raw_name
      |> to_string()
      |> String.replace(~r/^#/, "")
      |> String.trim()
      |> then(&if(&1 == "", do: "general", else: &1))
      |> String.downcase()
      |> String.replace(~r/[^a-z0-9\-_]/, "-")
      |> String.replace(~r/-+/, "-")
      |> String.replace(~r/^-|-$/, "")
      |> then(&if(&1 == "", do: "general", else: &1))

    existing =
      case Db.query(
             "SELECT * FROM anticeil_community_channels WHERE LOWER(name) = $1 OR id = $2 ORDER BY created_at ASC LIMIT 1",
             [
               clean_name,
               raw_name
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    cond do
      existing != nil ->
        existing

      true ->
        case Enum.find(State.get(:memory_channels) || [], fn channel ->
               is_map(channel) and
                 (String.downcase(to_string(channel["name"] || "")) == clean_name or
                    channel["id"] == raw_name)
             end) do
          nil -> create_new_channel(clean_name, raw_name, hub_id, platform_id)
          memory_channel -> memory_channel
        end
    end
  end

  defp create_new_channel(clean_name, _raw_name, hub_id, platform_id) do
    new_channel_id =
      "ch-#{clean_name}-#{System.system_time(:millisecond) |> Integer.to_string(36)}"

    Db.query(
      "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id) VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (id) DO NOTHING",
      [
        new_channel_id,
        clean_name,
        "Saluran bot otomatis untuk ##{clean_name}",
        "CHANNELS",
        hub_id,
        false,
        platform_id
      ]
    )

    formatted = %{
      "id" => new_channel_id,
      "name" => clean_name,
      "description" => "Saluran bot otomatis untuk ##{clean_name}",
      "category" => "CHANNELS",
      "hubId" => hub_id,
      "isDirectMessage" => false
    }

    State.update(:memory_channels, &(&1 ++ [formatted]))
    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_CHANNEL_CREATED", formatted)
    formatted
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end
end
