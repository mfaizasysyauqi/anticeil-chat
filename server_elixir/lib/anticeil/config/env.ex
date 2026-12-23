defmodule Anticeil.Config.Env do
  @default_allowed_origins [
    "https://app.anticeil.com",
    "https://dev-app.anticeil.com",
    "https://dev.app.anticeil.com",
    "https://chat.anticeil.com",
    "https://anticeil.com",
    "https://www.anticeil.com",
    "tauri://localhost",
    "https://tauri.localhost",
    "http://tauri.localhost"
  ]

  def port do
    (System.get_env("CHAT_API_PORT") || System.get_env("PORT") || "3007")
    |> String.to_integer()
  end

  def frontend_url do
    strip_trailing_slashes(
      System.get_env("CHAT_FRONTEND_URL") || System.get_env("AP_FRONTEND_URL") ||
        "https://app.anticeil.com"
    )
  end

  def oauth_redirect_base_url do
    strip_trailing_slashes(
      System.get_env("AP_FRONTEND_URL") || System.get_env("CHAT_FRONTEND_URL") ||
        "https://app.anticeil.com"
    )
  end

  def jwt_secret do
    configured =
      String.trim(System.get_env("AP_JWT_SECRET") || System.get_env("JWT_SECRET") || "")

    if configured != "" do
      configured
    else
      key = {__MODULE__, :ephemeral_jwt_secret}

      :global.trans({key, self()}, fn ->
        case :persistent_term.get(key, nil) do
          nil ->
            secret = :crypto.strong_rand_bytes(48) |> Base.encode16(case: :lower)
            :persistent_term.put(key, secret)
            secret

          secret ->
            secret
        end
      end)
    end
  end

  def jwt_private_key do
    read_pem("AP_JWT_PRIVATE_KEY")
  end

  def jwt_public_key do
    read_pem("AP_JWT_PUBLIC_KEY")
  end

  defp read_pem(name) do
    case System.get_env(name) do
      nil ->
        ""

      value ->
        value
        |> String.replace("\\n", "\n")
        |> String.trim()
    end
  end

  def dew_requests_per_day do
    case Integer.parse(String.trim(System.get_env("AP_DEW_REQUESTS_PER_DAY") || "")) do
      {value, _} when value > 0 -> value
      _ -> 3100
    end
  end

  def dew_free_quota_share do
    case Float.parse(String.trim(System.get_env("AP_DEW_FREE_QUOTA_SHARE") || "")) do
      {value, _} when value >= 0 and value <= 1 -> value
      _ -> 0.25
    end
  end

  def internal_service_token do
    String.trim(System.get_env("AP_INTERNAL_SERVICE_TOKEN") || "")
  end

  def admin_emails do
    configured =
      (System.get_env("PLATFORM_ADMIN_EMAILS") || "")
      |> String.split(",")
      |> Enum.map(&(&1 |> String.trim() |> String.downcase()))
      |> Enum.reject(&(&1 == ""))

    if configured == [], do: ["anticeil.official@gmail.com"], else: configured
  end

  def is_official_platform_admin_email(email) do
    clean = email |> to_string() |> String.trim() |> String.downcase()
    clean != "" and clean in admin_emails()
  end

  def allowed_origins do
    extras =
      (System.get_env("ALLOWED_CORS_ORIGINS") || System.get_env("CORS_ALLOWED_ORIGINS") || "")
      |> String.split(",")
      |> Enum.map(&normalize_origin_candidate/1)
      |> Enum.reject(&(&1 == ""))

    ([frontend_url(), oauth_redirect_base_url()] ++ @default_allowed_origins ++ extras)
    |> Enum.map(&normalize_origin_candidate/1)
    |> Enum.reject(&(&1 == ""))
    |> Enum.uniq()
  end

  def is_allowed_origin(nil), do: false

  def is_allowed_origin(origin) do
    raw = String.trim(to_string(origin))

    normalized =
      cond do
        raw == "" -> ""
        raw == "null" -> ""
        true -> normalize_origin_candidate(raw)
      end

    cond do
      normalized == "" ->
        false

      normalized in allowed_origins() ->
        true

      allow_local_origin?() and local_origin?(normalized) ->
        true

      true ->
        false
    end
  end

  def postgres_connection_string do
    String.trim(System.get_env("DATABASE_URL") || System.get_env("AP_POSTGRES_URL") || "")
  end

  def debug_tools? do
    String.downcase(String.trim(System.get_env("AP_DEBUG_TOOLS") || "")) in ["true", "1"]
  end

  def google_client_id do
    String.trim(System.get_env("GOOGLE_CLIENT_ID") || System.get_env("AP_GOOGLE_CLIENT_ID") || "")
  end

  def google_client_secret do
    String.trim(
      System.get_env("GOOGLE_CLIENT_SECRET") || System.get_env("AP_GOOGLE_CLIENT_SECRET") || ""
    )
  end

  def google_oauth_client_id do
    String.trim(
      System.get_env("GOOGLE_CLIENT_ID") || System.get_env("YOUTUBE_CLIENT_ID") ||
        System.get_env("AP_GOOGLE_CLIENT_ID") || ""
    )
  end

  def google_oauth_client_secret do
    String.trim(
      System.get_env("GOOGLE_CLIENT_SECRET") || System.get_env("YOUTUBE_CLIENT_SECRET") ||
        System.get_env("AP_GOOGLE_CLIENT_SECRET") || ""
    )
  end

  def google_redirect_uri do
    String.trim(
      System.get_env("GOOGLE_REDIRECT_URI") || System.get_env("AUTH_REDIRECT_URI") ||
        "#{strip_trailing_slashes(System.get_env("AP_FRONTEND_URL") || System.get_env("CHAT_FRONTEND_URL") || "https://app.anticeil.com")}/redirect"
    )
  end

  def github_client_id do
    String.trim(
      System.get_env("GITHUB_CLIENT_ID") || System.get_env("AP_GITHUB_CLIENT_ID") ||
        System.get_env("GH_OAUTH_CLIENT_ID") || ""
    )
  end

  def microsoft_client_id do
    String.trim(
      System.get_env("MICROSOFT_CLIENT_ID") || System.get_env("AP_MICROSOFT_CLIENT_ID") || ""
    )
  end

  def microsoft_client_secret do
    String.trim(
      System.get_env("MICROSOFT_CLIENT_SECRET") || System.get_env("AP_MICROSOFT_CLIENT_SECRET") ||
        ""
    )
  end

  def okta_client_id do
    String.trim(System.get_env("OKTA_CLIENT_ID") || System.get_env("AP_OKTA_CLIENT_ID") || "")
  end

  def okta_client_secret do
    String.trim(
      System.get_env("OKTA_CLIENT_SECRET") || System.get_env("AP_OKTA_CLIENT_SECRET") || ""
    )
  end

  def okta_domain do
    (System.get_env("OKTA_DOMAIN") || System.get_env("AP_OKTA_DOMAIN") || "")
    |> String.trim()
    |> String.replace(~r{^https?://}, "")
    |> String.trim_trailing("/")
  end

  def notion_client_id do
    String.trim(System.get_env("NOTION_CLIENT_ID") || System.get_env("AP_NOTION_CLIENT_ID") || "")
  end

  def notion_client_secret do
    String.trim(
      System.get_env("NOTION_CLIENT_SECRET") || System.get_env("AP_NOTION_CLIENT_SECRET") || ""
    )
  end

  def github_client_secret do
    String.trim(
      System.get_env("GITHUB_CLIENT_SECRET") || System.get_env("AP_GITHUB_CLIENT_SECRET") ||
        System.get_env("GH_OAUTH_CLIENT_SECRET") || ""
    )
  end

  def github_callback_url do
    configured = String.trim(System.get_env("GITHUB_CALLBACK_URL") || "")

    if configured != "" do
      configured
    else
      "#{frontend_url()}/api/v1/connectors/github/callback"
    end
  end

  def mcp_oauth_callback_url do
    configured = String.trim(System.get_env("MCP_OAUTH_CALLBACK_URL") || "")

    if configured != "" do
      configured
    else
      "#{oauth_redirect_base_url()}/api/v1/connectors/mcp/oauth/callback"
    end
  end

  def twitch_client_id do
    String.trim(System.get_env("TWITCH_CLIENT_ID") || System.get_env("AP_TWITCH_CLIENT_ID") || "")
  end

  def twitch_client_secret do
    String.trim(
      System.get_env("TWITCH_CLIENT_SECRET") || System.get_env("AP_TWITCH_CLIENT_SECRET") || ""
    )
  end

  def twitch_callback_url do
    configured = String.trim(System.get_env("TWITCH_CALLBACK_URL") || "")

    if configured != "" do
      configured
    else
      "#{frontend_url()}/api/v1/connectors/creator/twitch/callback"
    end
  end

  def youtube_client_id do
    String.trim(
      System.get_env("YOUTUBE_CLIENT_ID") || System.get_env("GOOGLE_CLIENT_ID") ||
        System.get_env("AP_GOOGLE_CLIENT_ID") || ""
    )
  end

  def youtube_client_secret do
    String.trim(
      System.get_env("YOUTUBE_CLIENT_SECRET") || System.get_env("GOOGLE_CLIENT_SECRET") ||
        System.get_env("AP_GOOGLE_CLIENT_SECRET") || ""
    )
  end

  def youtube_callback_url do
    configured = String.trim(System.get_env("YOUTUBE_CALLBACK_URL") || "")

    if configured != "" do
      configured
    else
      "#{frontend_url()}/api/v1/connectors/creator/youtube/callback"
    end
  end

  def livekit_url, do: String.trim(System.get_env("LIVEKIT_URL") || "")
  def livekit_api_key, do: String.trim(System.get_env("LIVEKIT_API_KEY") || "")
  def livekit_api_secret, do: String.trim(System.get_env("LIVEKIT_API_SECRET") || "")

  def s3_endpoint,
    do: String.trim(System.get_env("AP_S3_ENDPOINT") || System.get_env("S3_ENDPOINT") || "")

  def s3_region,
    do: String.trim(System.get_env("AP_S3_REGION") || System.get_env("S3_REGION") || "auto")

  def s3_bucket,
    do: String.trim(System.get_env("AP_S3_BUCKET") || System.get_env("S3_BUCKET") || "")

  def s3_access_key_id do
    String.trim(System.get_env("AP_S3_ACCESS_KEY_ID") || System.get_env("S3_ACCESS_KEY_ID") || "")
  end

  def s3_secret_access_key do
    String.trim(
      System.get_env("AP_S3_SECRET_ACCESS_KEY") || System.get_env("S3_SECRET_ACCESS_KEY") || ""
    )
  end

  def s3_public_url do
    strip_trailing_slashes(
      System.get_env("AP_S3_PUBLIC_URL") || System.get_env("S3_PUBLIC_URL") || ""
    )
  end

  def s3_key_prefix do
    (System.get_env("AP_S3_KEY_PREFIX") || System.get_env("S3_KEY_PREFIX") || "")
    |> String.trim()
    |> String.trim("/")
  end

  def groq_api_key,
    do: String.trim(System.get_env("GROQ_API_KEY") || System.get_env("AP_GROQ_API_KEY") || "")

  def local_stt_url do
    strip_trailing_slashes(
      String.trim(System.get_env("AP_LOCAL_STT_URL") || System.get_env("LOCAL_STT_URL") || "")
    )
  end

  def local_stt_model do
    String.trim(
      System.get_env("AP_LOCAL_STT_MODEL") || System.get_env("LOCAL_STT_MODEL") || "small"
    )
  end

  def openai_api_key,
    do: String.trim(System.get_env("OPENAI_API_KEY") || System.get_env("AP_OPENAI_API_KEY") || "")

  def anthropic_api_key do
    String.trim(
      System.get_env("ANTHROPIC_API_KEY") || System.get_env("AP_ANTHROPIC_API_KEY") || ""
    )
  end

  def openrouter_api_key do
    String.trim(
      System.get_env("AP_OPENROUTER_API_KEY") || System.get_env("OPENROUTER_API_KEY") || ""
    )
  end

  def openrouter_model do
    String.trim(
      System.get_env("AP_OPENROUTER_FAST_MODEL") || System.get_env("AP_OPENROUTER_SMART_MODEL") ||
        "openrouter/free"
    )
  end

  def omniroute_base_url do
    strip_trailing_slashes(
      System.get_env("AP_OMNIROUTE_BASE_URL") || "http://172.18.0.1:20129/v1"
    )
  end

  def omniroute_api_key, do: String.trim(System.get_env("AP_OMNIROUTE_API_KEY") || "")

  def omniroute_text_model do
    String.trim(
      System.get_env("AP_OMNIROUTE_TEXT_MODEL") || "openrouter/nvidia/nemotron-3.5-super-vl:free"
    )
  end

  def omniroute_stt_model do
    String.trim(System.get_env("AP_OMNIROUTE_STT_MODEL") || "groq/whisper-large-v3-turbo")
  end

  def studio_clip_model do
    String.trim(System.get_env("AP_STUDIO_CLIP_MODEL") || omniroute_text_model())
  end

  def kokoro_tts_url do
    strip_trailing_slashes(
      System.get_env("KOKORO_TTS_URL") || System.get_env("AP_KOKORO_TTS_URL") || ""
    )
  end

  def huggingface_token do
    String.trim(System.get_env("HF_TOKEN") || System.get_env("HUGGINGFACE_TOKEN") || "")
  end

  def copilot_daily_spend_cap_usd do
    with_value(System.get_env("COPILOT_DAILY_SPEND_CAP_USD"), 25, &(&1 > 0), 25)
  end

  def copilot_free_user_daily_spend_cap_usd do
    with_value(System.get_env("COPILOT_FREE_USER_DAILY_SPEND_CAP_USD"), 0.5, &(&1 > 0), 0.5)
  end

  def copilot_free_trial_seconds do
    with_value(System.get_env("COPILOT_FREE_TRIAL_SECONDS"), 240, &(&1 >= 180 and &1 <= 300), 240)
  end

  def copilot_free_warmup_daily_seconds do
    with_value(System.get_env("COPILOT_FREE_WARMUP_SECONDS"), 900, &(&1 > 0), 900)
  end

  defp with_value(raw, default, predicate, fallback) do
    case Float.parse(raw || "") do
      {value, _} -> if predicate.(value), do: value, else: fallback
      :error -> if predicate.(default), do: default, else: fallback
    end
  end

  defp strip_trailing_slashes(value) do
    String.replace(to_string(value), ~r/\/+$/, "")
  end

  def normalize_origin_candidate(value) do
    trimmed = value |> to_string() |> String.trim() |> String.replace(~r/\/+$/, "")

    cond do
      trimmed == "" -> ""
      trimmed == "tauri://localhost" -> trimmed
      true -> normalize_url_origin(trimmed)
    end
  end

  defp normalize_url_origin(trimmed) do
    uri = URI.parse(trimmed)

    if uri.scheme in ["http", "https", "tauri"] and is_binary(uri.host) and uri.host != "" do
      port =
        cond do
          uri.port != nil -> uri.port
          uri.scheme == "https" -> 443
          uri.scheme == "http" -> 80
          true -> nil
        end

      default_port =
        (uri.scheme == "https" and port == 443) or (uri.scheme == "http" and port == 80)

      origin =
        if default_port or port == nil do
          "#{uri.scheme}://#{String.downcase(uri.host)}"
        else
          "#{uri.scheme}://#{String.downcase(uri.host)}:#{port}"
        end

      origin
    else
      ""
    end
  rescue
    _ -> ""
  end

  defp allow_local_origin? do
    System.get_env("NODE_ENV") != "production" or
      System.get_env("ALLOW_LOCALHOST_CORS") == "true" or
      Regex.match?(~r/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i, frontend_url())
  end

  defp local_origin?(origin) do
    Regex.match?(~r/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d{1,5})?$/i, origin)
  end
end
