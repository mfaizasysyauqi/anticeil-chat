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
end
