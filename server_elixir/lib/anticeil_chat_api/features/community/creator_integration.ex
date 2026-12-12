defmodule AnticeilChatApi.Features.Community.CreatorIntegration do
  def normalize_creator_channel(provider, raw_input) do
    trimmed = raw_input |> to_string() |> String.trim()

    if trimmed == "" do
      {:error, "Nama channel atau tautan wajib diisi."}
    else
      if provider == "twitch" do
        normalize_twitch(trimmed)
      else
        normalize_youtube(trimmed)
      end
    end
  end

  defp normalize_twitch(trimmed) do
    slug =
      case Regex.run(~r/twitch\.tv\/([a-zA-Z0-9_]{2,32})/i, trimmed) do
        [_, slug] -> slug
        _ -> trimmed
      end

    slug =
      slug
      |> String.replace(~r/^@/, "")
      |> String.trim()
      |> String.downcase()

    if Regex.match?(~r/^[a-z0-9_]{2,32}$/, slug) do
      {:ok, %{accountName: slug, channelUrl: "https://www.twitch.tv/#{slug}"}}
    else
      {:error, "Username Twitch harus 2-32 karakter huruf, angka, atau garis bawah (_)."}
    end
  end

  defp normalize_youtube(trimmed) do
    channel_id =
      case Regex.run(~r/youtube\.com\/channel\/(UC[a-zA-Z0-9_-]{8,})/i, trimmed) do
        [_, id] -> id
        _ -> if Regex.match?(~r/^UC[a-zA-Z0-9_-]{8,}$/, trimmed), do: trimmed, else: ""
      end

    if channel_id != "" do
      {:ok,
       %{accountName: channel_id, channelUrl: "https://www.youtube.com/channel/#{channel_id}"}}
    else
      handle =
        case Regex.run(~r/youtube\.com\/(?:@|c\/|user\/)([a-zA-Z0-9._-]{2,50})/i, trimmed) do
          [_, handle] -> handle
          _ -> trimmed
        end

      clean_handle = handle |> String.replace(~r/^@/, "") |> String.trim()

      if Regex.match?(~r/^[a-zA-Z0-9._-]{2,50}$/, clean_handle) do
        {:ok,
         %{
           accountName: "@#{clean_handle}",
           channelUrl: "https://www.youtube.com/@#{clean_handle}"
         }}
      else
        {:error, "Handle YouTube (@nama) atau URL channel tidak valid."}
      end
    end
  end

  def verify_creator_channel_public(provider, normalized, options \\ %{}) do
    if options[:skipLookup] == true do
      %{verifiedOnline: false, emotes: []}
    else
      if provider == "twitch" do
        verify_twitch(normalized, options)
      else
        verify_youtube(normalized)
      end
    end
  end

  defp verify_twitch(normalized, options) do
    slug = String.downcase(normalized.accountName)

    {verified_online, display_title, avatar_url} =
      case Req.get("https://api.ivr.fi/v2/twitch/user?login=#{URI.encode_www_form(slug)}",
             receive_timeout: 2500,
             retry: false
           ) do
        {:ok, %{status: status, body: data}} when status < 400 ->
          user = if is_list(data), do: List.first(data), else: data

          if is_map(user) and (user["displayName"] || user["login"]) do
            {true, user["displayName"] || user["login"], user["logo"]}
          else
            {false, nil, nil}
          end

        _ ->
          {false, nil, nil}
      end

    emotes = if options[:fetchEmotes] == true, do: fetch_twitch_emotes(slug), else: []

    %{
      verifiedOnline: verified_online,
      displayTitle: display_title,
      avatarUrl: avatar_url,
      emotes: emotes
    }
  end

  defp fetch_twitch_emotes(slug) do
    case Req.get("https://api.ivr.fi/v2/twitch/emotes/#{URI.encode_www_form(slug)}",
           receive_timeout: 2500,
           retry: false
         ) do
      {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
        pools =
          List.wrap(data["subscriberEmotes"]) ++
            List.wrap(data["followerEmotes"]) ++ List.wrap(data["bitEmotes"])

        Enum.reduce_while(pools, [], fn item, acc ->
          code =
            item["code"]
            |> to_string()
            |> String.replace(~r/[^a-zA-Z0-9_]/, "")
            |> String.slice(0, 32)

          url =
            if item["id"],
              do: "https://static-cdn.jtvnw.net/emoticons/v2/#{item["id"]}/default/dark/2.0",
              else: ""

          if code != "" and url != "" and
               not Enum.any?(acc, &(String.downcase(&1.name) == String.downcase(code))) do
            if length(acc) + 1 >= 25,
              do: {:halt, acc ++ [%{name: code, url: url}]},
              else: {:cont, acc ++ [%{name: code, url: url}]}
          else
            {:cont, acc}
          end
        end)

      _ ->
        []
    end
  end

  defp verify_youtube(normalized) do
    oembed_url =
      "https://www.youtube.com/oembed?url=#{URI.encode_www_form(normalized.channelUrl)}&format=json"

    case Req.get(oembed_url, receive_timeout: 2500, retry: false) do
      {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
        %{
          verifiedOnline: true,
          displayTitle: data["author_name"] || data["title"] || normalized.accountName,
          avatarUrl: data["thumbnail_url"],
          emotes: []
        }

      _ ->
        verify_youtube_html(normalized)
    end
  end

  defp verify_youtube_html(normalized) do
    case AnticeilChatApi.Core.Net.assert_safe_external_http_url(normalized.channelUrl) do
      {:ok, _} ->
        case Req.get(normalized.channelUrl,
               headers: [{"user-agent", "Anticeil-Colony/1.0"}],
               receive_timeout: 2500,
               retry: false
             ) do
          {:ok, %{status: status, body: html}} when status < 400 ->
            html = to_string(html) |> String.slice(0, 120_000)

            title =
              case Regex.run(
                     ~r/<meta\s+property=["']og:title["']\s+content=["']([^"']+)["']/i,
                     html
                   ) do
                [_, title] -> title
                _ -> nil
              end

            image =
              case Regex.run(
                     ~r/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i,
                     html
                   ) do
                [_, image] -> image
                _ -> nil
              end

            if title do
              %{verifiedOnline: true, displayTitle: title, avatarUrl: image, emotes: []}
            else
              %{verifiedOnline: false, emotes: []}
            end

          _ ->
            %{verifiedOnline: false, emotes: []}
        end

      _ ->
        %{verifiedOnline: false, emotes: []}
    end
  end

  def get_hub_integrations_record(hub_id) do
    from_db =
      case AnticeilChatApi.Core.Db.query(
             "SELECT integrations FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
             [hub_id]
           ) do
        {:ok, [row | _]} ->
          case AnticeilChatApi.Features.Community.Runtime.parse_json_safe(
                 row["integrations"],
                 %{}
               ) do
            %{} = parsed -> parsed
            _ -> nil
          end

        _ ->
          nil
      end

    from_db ||
      case Enum.find(
             AnticeilChatApi.Features.Community.Engine.State.get(:memory_hubs) || [],
             &(is_map(&1) and &1["id"] == hub_id)
           ) do
        %{"integrations" => integrations} when is_map(integrations) -> integrations
        _ -> nil
      end ||
      case AnticeilChatApi.Core.Kv.get("colony_integrations_#{hub_id}", nil) do
        %{} = kv_int -> kv_int
        _ -> %{}
      end
  end

  def persist_hub_integrations_record(hub_id, integrations) do
    AnticeilChatApi.Core.Db.query(
      "UPDATE anticeil_community_hubs SET integrations = $1, updated_at = NOW() WHERE id = $2",
      [Jason.encode!(integrations), hub_id]
    )

    AnticeilChatApi.Features.Community.Engine.State.update(:memory_hubs, fn hubs ->
      Enum.map(hubs || [], fn hub ->
        if is_map(hub) and hub["id"] == hub_id,
          do: Map.put(hub, "integrations", integrations),
          else: hub
      end)
    end)

    AnticeilChatApi.Core.Kv.set("colony_integrations_#{hub_id}", integrations)

    AnticeilChatApi.Realtime.emit_global("COMMUNITY_HUB_UPDATED", %{
      "id" => hub_id,
      "integrations" => integrations
    })

    integrations
  end

  def save_creator_integration(hub_id, provider, body, actor_name \\ nil) do
    raw_input =
      body["channelUrl"] || body["accountName"] || body["channelName"] || body["input"] || ""

    case normalize_creator_channel(provider, raw_input) do
      {:error, error} ->
        {:error, 400, error}

      {:ok, normalized} ->
        all_integrations = get_hub_integrations_record(hub_id)
        prev = if is_map(all_integrations[provider]), do: all_integrations[provider], else: %{}

        public_meta =
          verify_creator_channel_public(provider, normalized, %{
            skipLookup: body["skipPublicLookup"] == true
          })

        now_iso = AnticeilChatApi.Core.Time.now_iso()

        grace_period_days =
          if to_int(body["gracePeriodDays"]) in [1, 3, 7, 14, 30],
            do: to_int(body["gracePeriodDays"]),
            else: to_int(prev["gracePeriodDays"] || 7)

        entry =
          prev
          |> Map.put("connected", true)
          |> Map.put("channelUrl", normalized.channelUrl)
          |> Map.put(
            "displayTitle",
            public_meta[:displayTitle] || body["displayTitle"] || prev["displayTitle"] ||
              normalized.accountName
          )
          |> Map.put(
            "avatarUrl",
            public_meta[:avatarUrl] || body["avatarUrl"] || prev["avatarUrl"] || nil
          )
          |> Map.put("verifiedOnline", public_meta.verifiedOnline)
          |> Map.put(
            "roleId",
            if(Map.has_key?(body, "roleId"), do: body["roleId"] || nil, else: prev["roleId"])
          )
          |> Map.put(
            "roleName",
            if(Map.has_key?(body, "roleName"),
              do: body["roleName"] || nil,
              else: prev["roleName"]
            )
          )
          |> Map.put("gracePeriodDays", grace_period_days)
          |> Map.put(
            "autoAssignRole",
            if(Map.has_key?(body, "autoAssignRole"),
              do: body["autoAssignRole"] == true,
              else: prev["autoAssignRole"] != false
            )
          )
          |> Map.put(
            "syncEmotes",
            if(provider == "twitch",
              do:
                if(Map.has_key?(body, "syncEmotes"),
                  do: body["syncEmotes"] == true,
                  else: prev["syncEmotes"] == true
                ),
              else: nil
            )
          )
          |> Map.put(
            "notificationChannelId",
            if(Map.has_key?(body, "notificationChannelId"),
              do: body["notificationChannelId"] || nil,
              else: prev["notificationChannelId"]
            )
          )
          |> Map.put(
            "liveAnnouncementsEnabled",
            if(Map.has_key?(body, "liveAnnouncementsEnabled"),
              do: body["liveAnnouncementsEnabled"] == true,
              else: prev["liveAnnouncementsEnabled"] != false
            )
          )
          |> Map.put("connectedAt", prev["connectedAt"] || now_iso)
          |> Map.put("updatedAt", now_iso)
          |> then(fn entry ->
            if provider == "twitch",
              do: Map.put(entry, "accountName", normalized.accountName),
              else: Map.put(entry, "channelName", normalized.accountName)
          end)

        next_all = Map.put(all_integrations, provider, entry)
        persist_hub_integrations_record(hub_id, next_all)

        AnticeilChatApi.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CREATOR_INTEGRATION_CONNECTED",
          actorName: actor_name || "Admin",
          targetName: normalized.accountName,
          details: %{
            "provider" => provider,
            "channelUrl" => normalized.channelUrl,
            "verifiedOnline" => public_meta.verifiedOnline
          }
        })

        {:ok, %{provider: provider, integration: entry, integrations: next_all}}
    end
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

  def announce_creator_live_test(hub_id, provider, body \\ %{}, actor_name \\ nil) do
    all_integrations = get_hub_integrations_record(hub_id)
    config = all_integrations[provider]

    if not is_map(config) or config["connected"] != true do
      label = if provider == "twitch", do: "Twitch", else: "YouTube"
      {:error, 400, "Integrasi #{label} belum terhubung."}
    else
      target_channel_id = body["channelId"] || config["notificationChannelId"]

      if target_channel_id in [nil, ""] do
        {:error, 400,
         "Pilih saluran notifikasi terlebih dahulu sebelum mengirim uji pengumuman live."}
      else
        creator_label =
          config["displayTitle"] || config["accountName"] || config["channelName"] || provider

        stream_url =
          body["streamUrl"] || config["channelUrl"] ||
            if(provider == "twitch",
              do: "https://twitch.tv/#{config["accountName"]}",
              else: "https://youtube.com"
            )

        title =
          body["title"]
          |> to_string()
          |> String.trim()
          |> then(fn
            "" ->
              if provider == "twitch",
                do: "#{creator_label} sedang LIVE di Twitch!",
                else: "#{creator_label} merilis siaran / video baru di YouTube!"

            value ->
              value
          end)

        provider_label = if provider == "twitch", do: "Twitch Creator", else: "YouTube Creator"

        attachments = [
          %{
            "type" => "embed",
            "title" => title,
            "url" => stream_url,
            "description" =>
              "Notifikasi otomatis dari integrasi #{provider_label} - #{stream_url}",
            "color" => if(provider == "twitch", do: "#9146ff", else: "#ef4444")
          }
        ]

        live_message = %{
          "id" => "msg-live-#{System.system_time(:millisecond)}-#{random_hex(3)}",
          "channelId" => target_channel_id,
          "senderId" => "bot-#{provider}",
          "senderName" => if(provider == "twitch", do: "Twitch Live", else: "YouTube Creator"),
          "senderEmail" => "#{provider}@anticeil.internal",
          "senderAvatar" => config["avatarUrl"] || nil,
          "senderRole" => "bot",
          "content" => "**#{title}**\nTonton sekarang: #{stream_url}",
          "createdAt" => AnticeilChatApi.Core.Time.now_iso(),
          "attachments" => attachments,
          "reactions" => %{},
          "replyTo" => nil
        }

        AnticeilChatApi.Core.Db.query(
          """
          INSERT INTO anticeil_community_messages
            (id, channel_id, sender_id, sender_name, sender_email, sender_avatar, sender_role, content, attachments, reactions, created_at, reply_to)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          """,
          [
            live_message["id"],
            live_message["channelId"],
            live_message["senderId"],
            live_message["senderName"],
            live_message["senderEmail"],
            live_message["senderAvatar"],
            live_message["senderRole"],
            live_message["content"],
            Jason.encode!(live_message["attachments"]),
            Jason.encode!(live_message["reactions"]),
            AnticeilChatApi.Core.Time.parse_ms(live_message["createdAt"])
            |> DateTime.from_unix!(:millisecond),
            nil
          ]
        )

        AnticeilChatApi.Features.Community.Engine.State.update(:memory_messages, fn existing ->
          existing = if is_map(existing), do: existing, else: %{}
          Map.update(existing, target_channel_id, [live_message], &(&1 ++ [live_message]))
        end)

        AnticeilChatApi.Realtime.emit_global("COMMUNITY_CHAT_MESSAGE", live_message)

        AnticeilChatApi.Features.Community.Crosspost.deliver_followed_channel_crossposts(%{
          sourceChannelId: target_channel_id,
          sourceMessage: live_message
        })

        AnticeilChatApi.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CREATOR_LIVE_TEST_SENT",
          actorName: actor_name || "Admin",
          targetName: creator_label,
          details: %{"provider" => provider, "channelId" => target_channel_id}
        })

        {:ok, live_message}
      end
    end
  end

  def disconnect_creator_integration(hub_id, provider, actor_name \\ nil) do
    all_integrations = get_hub_integrations_record(hub_id)
    next_all = Map.delete(all_integrations, provider)
    persist_hub_integrations_record(hub_id, next_all)

    AnticeilChatApi.Features.Community.Audit.record_colony_audit_log(%{
      hubId: hub_id,
      action: "CREATOR_INTEGRATION_DISCONNECTED",
      actorName: actor_name || "Admin",
      targetName: provider,
      details: %{"provider" => provider}
    })

    {:ok, %{provider: provider, integrations: next_all}}
  end

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
