defmodule Anticeil.Features.Mcp.Domain.McpOAuthServer do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Features.Connectors.Data.Clients.McpClient

  @access_ttl_ms 60 * 60 * 1000
  @refresh_ttl_ms 30 * 24 * 60 * 60 * 1000
  @code_ttl_ms 10 * 60 * 1000
  @cimd_cache_ttl_ms 60 * 60 * 1000

  def access_ttl_seconds, do: div(@access_ttl_ms, 1000)

  def register_client(body) do
    redirect_uris =
      body["redirect_uris"]
      |> List.wrap()
      |> Enum.filter(&is_binary/1)
      |> Enum.map(&String.trim/1)
      |> Enum.reject(&(&1 == ""))
      |> Enum.uniq()

    if redirect_uris == [] do
      {:error, "redirect_uris wajib diisi."}
    else
      client_id = "mcc_" <> random()

      client = %{
        "clientId" => client_id,
        "clientName" => client_name(body["client_name"]),
        "redirectUris" => redirect_uris,
        "createdAt" => now()
      }

      Kv.set(client_key(client_id), client)
      {:ok, client}
    end
  end

  def get_client(client_id) do
    case Kv.get(client_key(to_string(client_id)), nil) do
      %{"clientId" => _} = client -> client
      _ -> nil
    end
  end

  def resolve_client(client_id) do
    client_id = to_string(client_id)

    case get_client(client_id) do
      %{} = client -> client
      nil -> if cimd_client_id?(client_id), do: fetch_cimd_client(client_id), else: nil
    end
  end

  def validate_redirect(client, redirect_uri) do
    to_string(redirect_uri) in List.wrap(client["redirectUris"])
  end

  def validate_scope(raw) do
    requested =
      raw
      |> to_string()
      |> String.split(" ", trim: true)

    case ApiKeys.normalize_scopes(requested) do
      {:ok, scopes} -> scopes
      {:error, _message} -> ApiKeys.read_scopes()
    end
  end

  def scope_string(scopes) when is_list(scopes), do: Enum.join(scopes, " ")

  def issue_code(user_id, client_id, redirect_uri, challenge, scopes, resource) do
    code = "mcc_" <> random()

    Kv.set(code_key(code), %{
      "userId" => user_id,
      "clientId" => client_id,
      "redirectUri" => redirect_uri,
      "codeChallenge" => challenge,
      "scope" => scope_string(scopes),
      "resource" => resource,
      "expiresAt" => now() + @code_ttl_ms
    })

    code
  end

  def consume_code(raw_code) do
    key = code_key(to_string(raw_code))
    data = Kv.get(key, nil)
    Kv.set(key, nil)

    cond do
      not is_map(data) -> {:error, "invalid_grant"}
      now() > (data["expiresAt"] || 0) -> {:error, "invalid_grant"}
      true -> {:ok, data}
    end
  end

  def verify_pkce(challenge, verifier) when is_binary(challenge) and challenge != "" do
    if is_binary(verifier) and verifier != "" do
      expected = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)
      byte_size(expected) == byte_size(challenge) and :crypto.hash_equals(expected, challenge)
    else
      false
    end
  end

  def verify_pkce(_challenge, _verifier), do: false

  def issue_tokens(user_id, client_id, scope, resource) do
    access_token = "atm_" <> random()
    refresh_token = "atr_" <> random()

    base = %{
      "userId" => user_id,
      "clientId" => client_id,
      "scope" => scope,
      "resource" => resource
    }

    Kv.set(
      access_key(access_token),
      Map.merge(base, %{"expiresAt" => now() + @access_ttl_ms})
    )

    Kv.set(
      refresh_key(refresh_token),
      Map.merge(base, %{"expiresAt" => now() + @refresh_ttl_ms})
    )

    %{
      "access_token" => access_token,
      "token_type" => "Bearer",
      "expires_in" => access_ttl_seconds(),
      "refresh_token" => refresh_token,
      "scope" => scope
    }
  end

  def resolve_access(raw_token) do
    token = to_string(raw_token)

    if String.starts_with?(token, "atm_") do
      case Kv.get(access_key(token), nil) do
        %{"userId" => user_id} = data ->
          if now() > (data["expiresAt"] || 0) do
            nil
          else
            %{
              "id" => user_id,
              "apiKeyScopes" => scopes_list(data["scope"]),
              "oauthClientId" => data["clientId"]
            }
          end

        _ ->
          nil
      end
    else
      nil
    end
  end

  def refresh(raw_refresh) do
    key = refresh_key(to_string(raw_refresh))
    data = Kv.get(key, nil)
    Kv.set(key, nil)

    cond do
      not is_map(data) ->
        {:error, "invalid_grant"}

      now() > (data["expiresAt"] || 0) ->
        {:error, "invalid_grant"}

      true ->
        {:ok, issue_tokens(data["userId"], data["clientId"], data["scope"], data["resource"])}
    end
  end

  def revoke(raw_token) do
    token = to_string(raw_token)

    cond do
      String.starts_with?(token, "atm_") -> Kv.set(access_key(token), nil)
      String.starts_with?(token, "atr_") -> Kv.set(refresh_key(token), nil)
      true -> :ok
    end

    :ok
  end

  defp scopes_list(nil), do: []
  defp scopes_list(scope) when is_binary(scope), do: String.split(scope, " ", trim: true)
  defp scopes_list(_scope), do: []

  defp cimd_client_id?(client_id), do: String.starts_with?(client_id, "https://")

  defp fetch_cimd_client(url) do
    cache_key = "mcp_oauth_cimd_#{url}"

    case Kv.get(cache_key, nil) do
      %{"clientId" => ^url, "fetchedAt" => fetched_at} = cached when is_integer(fetched_at) ->
        if now() - fetched_at < @cimd_cache_ttl_ms, do: cached, else: refresh_cimd(cache_key, url)

      _ ->
        refresh_cimd(cache_key, url)
    end
  end

  defp refresh_cimd(cache_key, url) do
    case fetch_cimd_metadata(url) do
      %{} = client ->
        Kv.set(cache_key, Map.put(client, "fetchedAt", now()))
        client

      _ ->
        nil
    end
  end

  defp fetch_cimd_metadata(url) do
    with {:ok, safe_url} <- McpClient.validate_url(url),
         options = [retry: false, redirect: false, receive_timeout: 10_000] ++ http_options(),
         {:ok, %{status: status, body: body}} when status in 200..299 <-
           Req.get(safe_url, options),
         {:ok, metadata} <- decode_metadata(body) do
      redirect_uris =
        metadata["redirect_uris"]
        |> List.wrap()
        |> Enum.filter(&is_binary/1)
        |> Enum.map(&String.trim/1)
        |> Enum.reject(&(&1 == ""))

      if redirect_uris == [] do
        nil
      else
        %{
          "clientId" => url,
          "clientName" => client_name(metadata["client_name"]),
          "redirectUris" => redirect_uris
        }
      end
    else
      _ -> nil
    end
  end

  defp decode_metadata(body) when is_map(body), do: {:ok, body}

  defp decode_metadata(body) when is_binary(body) do
    case Jason.decode(body) do
      {:ok, %{} = map} -> {:ok, map}
      _ -> :error
    end
  end

  defp decode_metadata(_body), do: :error

  defp http_options do
    Application.get_env(:anticeil_chat_api, :mcp_http_options, [])
  end

  defp client_name(nil), do: "Aplikasi MCP"

  defp client_name(value) do
    name = value |> to_string() |> String.trim()
    if name == "", do: "Aplikasi MCP", else: String.slice(name, 0, 80)
  end

  defp client_key(id), do: "mcp_oauth_client_#{id}"
  defp code_key(code), do: "mcp_oauth_code_#{hash(code)}"
  defp access_key(token), do: "mcp_oauth_access_#{hash(token)}"
  defp refresh_key(token), do: "mcp_oauth_refresh_#{hash(token)}"

  defp hash(value), do: :crypto.hash(:sha256, value) |> Base.encode16(case: :lower)

  defp random, do: :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)

  defp now, do: System.system_time(:millisecond)
end
