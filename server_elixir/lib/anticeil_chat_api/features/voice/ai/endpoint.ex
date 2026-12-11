defmodule AnticeilChatApi.Features.Voice.Ai.Endpoint do
  alias AnticeilChatApi.Core.Net
  alias AnticeilChatApi.Features.Voice.HttpUpstreamError

  def resolve_safe_ai_endpoint_base(raw_base_url, default_base, using_server_managed_key) do
    clean_custom = raw_base_url |> to_string() |> String.trim() |> String.replace(~r/\/+$/, "")
    clean_default = default_base |> String.trim() |> String.replace(~r/\/+$/, "")

    cond do
      clean_custom == "" or clean_custom == clean_default ->
        cond do
          Regex.match?(~r/^https:\/\/[^\/]+/i, clean_default) ->
            clean_default

          System.get_env("ALLOW_LOCAL_AI_ENDPOINTS") == "true" ->
            clean_default

          true ->
            raise HttpUpstreamError,
              status_code: 400,
              code: "RESTRICTED_AI_BASE_URL",
              message: "Endpoint AI lokal tidak diizinkan dari server."
        end

      using_server_managed_key ->
        raise HttpUpstreamError,
          status_code: 400,
          code: "CUSTOM_BASE_URL_REQUIRES_CLIENT_KEY",
          message: "Custom baseUrl tidak diizinkan menggunakan API Key server."

      true ->
        case Net.assert_safe_external_http_url(clean_custom, allow_http: false) do
          {:ok, _} ->
            clean_custom

          {:error, reason} ->
            raise HttpUpstreamError,
              status_code: 400,
              code: "INVALID_AI_BASE_URL",
              message: "#{reason} URL endpoint AI tidak valid atau dibatasi."
        end
    end
  end
end
