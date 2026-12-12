defmodule Anticeil.Features.Community.Engine.SystemMessages do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Hubs, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Realtime

  def dispatch_colony_system_message(params) do
    hub =
      case params[:hub] do
        %{} = hub ->
          if hub["id"] || hub[:id], do: hub, else: Hubs.load_hub_record_by_id(params[:hubId])

        _ ->
          Hubs.load_hub_record_by_id(params[:hubId])
      end

    hub_id = hub && (hub["id"] || hub[:id])

    if is_nil(hub) or hub_id == "anticeil" do
      nil
    else
      eng =
        Hubs.normalize_engagement_settings(
          hub["engagementSettings"] || hub["engagement_settings"]
        )

      kind = params[:kind]
      force = params[:force] == true

      allowed =
        force or
          case kind do
            "welcome" -> eng["sendWelcomeMessage"]
            "boost" -> eng["sendBoostMessage"]
            "tips" -> eng["sendSetupTips"]
            _ -> false
          end

      if not allowed do
        nil
      else
        channel_id =
          params[:explicitChannelId] || Hubs.resolve_hub_system_channel_id(hub, eng)

        if channel_id in [nil, ""] do
          nil
        else
          build_and_send(hub, kind, channel_id, params)
        end
      end
    end
  end

  defp build_and_send(hub, kind, channel_id, params) do
    actor_id = params[:actorId] || "system"
    actor_name = params[:actorName] || "Anggota"
    actor_avatar = params[:actorAvatar]

    base_data = %{"kind" => kind, "colonyId" => hub["id"], "colonyName" => hub["name"]}

    {content, system_data} =
      case kind do
        "welcome" ->
          templates = Hubs.welcome_system_templates()
          template = Enum.at(templates, :rand.uniform(length(templates)) - 1)

          content =
            template
            |> String.replace("{user}", to_string(actor_name))
            |> String.replace("{colony}", to_string(hub["name"] || "Colony"))

          {content,
           Map.merge(base_data, %{
             "replyWelcomeSticker" => true,
             "targetUserId" => actor_id,
             "targetUserName" => actor_name,
             "targetUserAvatar" => actor_avatar
           })}

        "boost" ->
          boosts_count =
            if params[:boostsCount] != nil,
              do: to_int(params[:boostsCount]),
              else: to_int(hub["boostsCount"] || hub["boosts_count"] || 1)

          boost_tier =
            if params[:boostTier] != nil,
              do: to_int(params[:boostTier]),
              else: to_int(hub["boostTier"] || hub["boost_tier"] || 0)

          content =
            "#{actor_name} baru saja melakukan Boost pada #{hub["name"]}! 🎉 (Total: #{boosts_count} Boost • Level #{boost_tier})"

          {content,
           Map.merge(base_data, %{
             "targetUserId" => actor_id,
             "targetUserName" => actor_name,
             "targetUserAvatar" => actor_avatar,
             "boostsCount" => boosts_count,
             "boostTier" => boost_tier
           })}

        "tips" ->
          content =
            "Selamat datang di #{hub["name"]}! Berikut beberapa tips cepat untuk menyiapkan colony Anda agar langsung aktif."

          {content,
           Map.merge(base_data, %{
             "tips" => [
               %{"id" => "invite", "label" => "Undang teman ke colony ini"},
               %{"id" => "icon", "label" => "Personalisasi ikon & banner colony"},
               %{"id" => "channels", "label" => "Atur saluran teks, suara, dan topik"},
               %{"id" => "roles", "label" => "Buat peran (roles) dan izin anggota"}
             ]
           })}

        _ ->
          {nil, nil}
      end

    if is_nil(content) do
      nil
    else
      msg_id = "sys-#{System.system_time(:millisecond)}-#{random_suffix()}"

      sys_msg = %{
        "id" => msg_id,
        "channelId" => channel_id,
        "senderId" => actor_id,
        "senderName" => actor_name,
        "senderEmail" => "system@anticeil.com",
        "senderAvatar" => actor_avatar || nil,
        "senderRole" => "system",
        "content" => content,
        "createdAt" => Time.now_iso(),
        "attachments" => [
          %{
            "type" => "system_event",
            "url" => "",
            "name" => "system-#{kind}",
            "systemData" => system_data
          }
        ],
        "reactions" => %{},
        "replyTo" => nil
      }

      insert_message(sys_msg)
      append_to_memory(channel_id, sys_msg)
      Realtime.emit_global("COMMUNITY_CHAT_MESSAGE", sys_msg)
      sys_msg
    end
  end

  defp insert_message(sys_msg) do
    Db.query(
      """
      INSERT INTO anticeil_community_messages
        (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      """,
      [
        sys_msg["id"],
        sys_msg["channelId"],
        sys_msg["senderId"],
        sys_msg["senderName"],
        sys_msg["senderEmail"],
        sys_msg["senderAvatar"],
        sys_msg["senderRole"],
        sys_msg["content"],
        Jason.encode!(sys_msg["attachments"]),
        Jason.encode!(sys_msg["reactions"]),
        Time.parse_ms(sys_msg["createdAt"]) |> DateTime.from_unix!(:millisecond),
        nil
      ]
    )
  end

  defp append_to_memory(channel_id, sys_msg) do
    messages =
      State.update(:memory_messages, fn existing ->
        existing = if is_map(existing), do: existing, else: %{}
        Map.update(existing, channel_id, [sys_msg], fn list -> list ++ [sys_msg] end)
      end)

    KvParity.persist_core_store_kv("messages", messages)
  end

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

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
