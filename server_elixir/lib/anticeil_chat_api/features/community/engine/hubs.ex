defmodule AnticeilChatApi.Features.Community.Engine.Hubs do
  alias AnticeilChatApi.Core.{Db, Kv}

  @default_hub_engagement %{
    "sendWelcomeMessage" => true,
    "replyWelcomeSticker" => true,
    "sendBoostMessage" => true,
    "sendSetupTips" => true,
    "systemChannelId" => "",
    "activityFeedEnabled" => true,
    "defaultNotifications" => "all",
    "afkChannelId" => nil,
    "afkTimeout" => 300,
    "widgetEnabled" => false
  }

  @welcome_system_templates [
    "Selamat datang, {user}! Semoga betah di {colony}.",
    "{user} baru saja bergabung ke {colony}. Yuk sapa!",
    "Hore! {user} telah mendarat di {colony}.",
    "A wild {user} appeared di {colony}!",
    "Senang sekali melihatmu di {colony}, {user}!"
  ]

  def default_hub_engagement, do: @default_hub_engagement
  def welcome_system_templates, do: @welcome_system_templates

  def format_hub_summary(h, members_count \\ 1, role \\ "member") when is_map(h) do
    is_public =
      if Map.has_key?(h, "is_public"),
        do: h["is_public"] != false,
        else: get(h, :isPublic, true) != false

    boost_tier = to_int(get(h, :boost_tier, get(h, :boostTier, 0)))
    tags_raw = get(h, :tags, nil)
    tags = parse_json_field(tags_raw, ["komunitas"])

    %{
      "id" => get(h, :id, nil),
      "name" => get(h, :name, nil),
      "iconType" => get(h, :icon_type, get(h, :iconType, "code")),
      "initials" =>
        get(h, :initials, nil) || get(h, :name, "SV") |> String.slice(0, 2) |> String.upcase(),
      "description" => get(h, :description, "") || "",
      "inviteCode" => get(h, :invite_code, get(h, :inviteCode, nil)),
      "customInviteVanity" => get(h, :custom_invite_vanity, get(h, :customInviteVanity, nil)),
      "color" => get(h, :color, "bg-indigo-600") || "bg-indigo-600",
      "iconUrl" => get(h, :icon_url, get(h, :iconUrl, nil)),
      "serverBannerUrl" => get(h, :server_banner_url, get(h, :serverBannerUrl, nil)),
      "bannerUrl" => get(h, :banner_url, get(h, :bannerUrl, nil)),
      "inviteBackgroundUrl" => get(h, :invite_background_url, get(h, :inviteBackgroundUrl, nil)),
      "showBoostProgressBar" =>
        cond do
          Map.has_key?(h, "show_boost_progress_bar") -> h["show_boost_progress_bar"] == true
          Map.has_key?(h, :show_boost_progress_bar) -> h[:show_boost_progress_bar] == true
          true -> get(h, :showBoostProgressBar, false) == true
        end,
      "ownerId" => get(h, :owner_id, get(h, :ownerId, nil)),
      "isPublic" => is_public,
      "visibility" => get(h, :visibility, nil) || if(is_public, do: "public", else: "private"),
      "tags" => tags,
      "emojis" => parse_json_field(get(h, :emojis, nil), []),
      "stickers" => parse_json_field(get(h, :stickers, nil), :undefined),
      "sounds" => parse_json_field(get(h, :sounds, nil), :undefined),
      "boostsCount" => to_int(get(h, :boosts_count, get(h, :boostsCount, 0))),
      "boostTier" => boost_tier,
      "verified" => boost_tier >= 1 or (is_list(tags) and "verified" in tags),
      "role" => role,
      "membersCount" => members_count,
      "onlineCount" => members_count,
      "engagementSettings" =>
        parse_json_field(
          get(h, :engagement_settings, get(h, :engagementSettings, nil)),
          :undefined
        ),
      "communitySettings" =>
        parse_json_field(get(h, :community_settings, get(h, :communitySettings, nil)), :undefined),
      "onboarding" => parse_json_field(get(h, :onboarding, nil), %{"enabled" => false}),
      "safetySettings" =>
        parse_json_field(get(h, :safety_settings, get(h, :safetySettings, nil)), :undefined),
      "serverTag" => parse_json_field(get(h, :server_tag, get(h, :serverTag, nil)), :undefined),
      "accessSettings" =>
        parse_json_field(get(h, :access_settings, get(h, :accessSettings, nil)), :undefined),
      "installedApps" =>
        parse_json_field(get(h, :installed_apps, get(h, :installedApps, nil)), []),
      "templateSettings" =>
        parse_json_field(get(h, :template_settings, get(h, :templateSettings, nil)), :undefined),
      "integrations" => parse_json_field(get(h, :integrations, nil), :undefined),
      "tier" => get(h, :tier, "free") || "free",
      "ssoEnabled" => to_bool(get(h, :sso_enabled, get(h, :ssoEnabled, false))),
      "ssoProvider" => get(h, :sso_provider, get(h, :ssoProvider, nil)),
      "allowedEmailDomains" =>
        parse_json_field(
          get(h, :allowed_email_domains, get(h, :allowedEmailDomains, nil)),
          :undefined
        ),
      "defaultChannelId" => get(h, :default_channel_id, get(h, :defaultChannelId, nil)),
      "domainVerificationToken" =>
        get(h, :domain_verification_token, get(h, :domainVerificationToken, nil)),
      "domainVerified" => to_bool(get(h, :domain_verified, get(h, :domainVerified, false))),
      "ssoEnforced" => to_bool(get(h, :sso_enforced, get(h, :ssoEnforced, false)))
    }
    |> drop_undefined()
  end

  def normalize_engagement_settings(raw) do
    parsed =
      case raw do
        value when is_binary(value) ->
          case Jason.decode(value) do
            {:ok, decoded} when is_map(decoded) -> decoded
            _ -> %{}
          end

        value when is_map(value) ->
          value

        _ ->
          %{}
      end

    @default_hub_engagement
    |> Map.merge(parsed)
    |> Map.put("sendWelcomeMessage", parsed["sendWelcomeMessage"] != false)
    |> Map.put("replyWelcomeSticker", parsed["replyWelcomeSticker"] != false)
    |> Map.put("sendBoostMessage", parsed["sendBoostMessage"] != false)
    |> Map.put("sendSetupTips", parsed["sendSetupTips"] != false)
    |> Map.put("activityFeedEnabled", parsed["activityFeedEnabled"] != false)
    |> Map.put(
      "defaultNotifications",
      if(parsed["defaultNotifications"] == "mentions", do: "mentions", else: "all")
    )
    |> Map.put(
      "afkTimeout",
      if(to_int(parsed["afkTimeout"]) > 0, do: to_int(parsed["afkTimeout"]), else: 300)
    )
    |> Map.put("widgetEnabled", parsed["widgetEnabled"] == true)
  end

  def load_hub_record_by_id(hub_id) do
    if hub_id in [nil, ""] do
      nil
    else
      db_hub =
        case Db.query("SELECT * FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [hub_id]) do
          {:ok, [row | _]} -> format_hub_summary(row, 1, "member")
          _ -> nil
        end

      db_hub ||
        case Kv.get("colony_hubs_kv", []) do
          list when is_list(list) -> Enum.find(list, &(is_map(&1) and &1["id"] == hub_id))
          _ -> nil
        end
    end
  end

  def resolve_hub_system_channel_id(hub, eng) do
    hub_id = hub && (hub["id"] || hub[:id])

    if hub_id in [nil, ""] do
      nil
    else
      candidate_id =
        (eng && (eng["systemChannelId"] || eng[:systemChannelId])) || hub["defaultChannelId"] ||
          ""

      db_channels =
        case Db.query(
               """
               SELECT id, type FROM anticeil_community_channels
               WHERE hub_id = $1 AND (is_direct_message = false OR is_direct_message IS NULL)
               ORDER BY created_at ASC
               """,
               [hub_id]
             ) do
          {:ok, rows} ->
            rows
            |> Enum.filter(&(&1["type"] in [nil, "text", "forum"]))
            |> Enum.map(& &1["id"])

          _ ->
            nil
        end

      case db_channels do
        nil ->
          memory_channels =
            Kv.get("colony_channels_kv", [])
            |> List.wrap()
            |> Enum.filter(fn c ->
              is_map(c) and (c["hubId"] == hub_id or c["colonyId"] == hub_id) and
                not c["isDirectMessage"] and
                c["type"] in [nil, "text", "forum"]
            end)
            |> Enum.map(& &1["id"])

          cond do
            candidate_id != "" and candidate_id in memory_channels -> candidate_id
            true -> List.first(memory_channels)
          end

        channel_ids ->
          cond do
            candidate_id != "" and candidate_id in channel_ids -> candidate_id
            true -> List.first(channel_ids)
          end
      end
    end
  end

  defp drop_undefined(map) do
    Map.reject(map, fn {_key, value} -> value == :undefined end)
  end

  defp get(map, key, default) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> default
    end
  end

  defp parse_json_field(val, fallback) do
    cond do
      val in [nil] ->
        fallback

      is_binary(val) ->
        case Jason.decode(val) do
          {:ok, decoded} -> decoded
          _ -> fallback
        end

      true ->
        val
    end
  end

  defp to_bool(value), do: value in [true, 1, "1", "true", "t"]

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
end
