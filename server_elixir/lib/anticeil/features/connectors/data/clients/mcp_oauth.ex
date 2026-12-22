defmodule Anticeil.Features.Connectors.Data.Clients.McpOAuth do
  alias Anticeil.Features.Connectors.Data.Clients.McpClient

  @timeout 15_000
  @max_body_bytes 1_000_000

  def discover(url) do
    with {:ok, challenge} <- probe_challenge(url),
         {:ok, resource} <- fetch_resource_metadata(url, challenge),
         {:ok, server} <- fetch_server_metadata(resource) do
      check_pkce_support(server, resource)
    end
  end

  def register_client(discovery, redirect_uri, client_id, client_secret) do
    client_id = client_id |> to_string() |> String.trim()
    client_secret = client_secret |> to_string() |> String.trim()

    cond do
      client_id != "" ->
        {:ok,
         %{
           "clientId" => client_id,
           "clientSecret" => client_secret,
           "tokenAuthMethod" => default_token_auth_method(discovery, client_secret)
         }}

      is_binary(discovery["registrationEndpoint"]) and discovery["registrationEndpoint"] != "" ->
        register_dynamic(discovery["registrationEndpoint"], redirect_uri)

      true ->
        {:error, "Server OAuth ini tidak mendukung registrasi otomatis. Isi Client ID manual."}
    end
  end

  def pkce do
    verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
    challenge = :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false)
    %{"verifier" => verifier, "challenge" => challenge}
  end

  def authorization_url(discovery, params) do
    query =
      %{
        "response_type" => "code",
        "client_id" => params["clientId"],
        "redirect_uri" => params["redirectUri"],
        "code_challenge" => params["codeChallenge"],
        "code_challenge_method" => "S256",
        "state" => params["state"],
        "scope" => params["scope"],
        "resource" => params["resource"]
      }
      |> compact()
      |> URI.encode_query()

    "#{discovery["authorizationEndpoint"]}?#{query}"
  end

  def exchange_code(state, code) do
    form =
      %{
        "grant_type" => "authorization_code",
        "code" => code,
        "redirect_uri" => state["redirectUri"],
        "client_id" => state["clientId"],
        "code_verifier" => state["codeVerifier"],
        "resource" => state["resource"]
      }
      |> compact()

    token_request(
      state["tokenEndpoint"],
      form,
      state["clientId"],
      state["clientSecret"],
      state["tokenAuthMethod"]
    )
  end

  def refresh(server) do
    form =
      %{
        "grant_type" => "refresh_token",
        "refresh_token" => server["refreshToken"],
        "client_id" => server["clientId"],
        "resource" => server["resource"]
      }
      |> compact()

    token_request(
      server["tokenEndpoint"],
      form,
      server["clientId"],
      server["clientSecret"],
      server["tokenAuthMethod"]
    )
  end

  defp check_pkce_support(server, resource) do
    methods = server["codeChallengeMethods"]

    if is_list(methods) and methods != [] and "S256" not in methods do
      {:error, "Server OAuth tidak mendukung PKCE S256."}
    else
      {:ok, Map.merge(server, resource)}
    end
  end

  defp probe_challenge(url) do
    case McpClient.probe(url) do
      {:ok, _session} ->
        {:error, :no_auth_required}

      {:error, {:unauthorized, headers}} ->
        header = header_value(headers, "www-authenticate")

        {:ok,
         %{
           "resourceMetadata" => auth_param(header, "resource_metadata"),
           "scope" => auth_param(header, "scope")
         }}

      {:error, message} ->
        {:error, normalize_error(message)}
    end
  end

  defp fetch_resource_metadata(url, challenge) do
    candidates = resource_metadata_candidates(url, challenge["resourceMetadata"])

    with {:ok, prm} <- first_json(candidates, "metadata resource OAuth") do
      servers =
        prm["authorization_servers"] |> List.wrap() |> Enum.filter(&is_binary/1)

      scopes = prm["scopes_supported"] |> List.wrap() |> Enum.filter(&is_binary/1)

      scope =
        if challenge["scope"] in [nil, ""], do: Enum.join(scopes, " "), else: challenge["scope"]

      {:ok,
       %{
         "resource" => if(is_binary(prm["resource"]), do: prm["resource"], else: url),
         "authorizationServers" => servers,
         "scope" => scope
       }}
    end
  end

  defp fetch_server_metadata(resource) do
    issuer =
      case resource["authorizationServers"] do
        [first | _] -> first
        _ -> origin_of(resource["resource"])
      end

    with {:ok, meta} <-
           first_json(server_metadata_candidates(issuer), "metadata authorization server") do
      authorization_endpoint = meta["authorization_endpoint"]
      token_endpoint = meta["token_endpoint"]

      if is_binary(authorization_endpoint) and authorization_endpoint != "" and
           is_binary(token_endpoint) and token_endpoint != "" do
        {:ok,
         %{
           "issuer" => issuer,
           "authorizationEndpoint" => authorization_endpoint,
           "tokenEndpoint" => token_endpoint,
           "registrationEndpoint" => meta["registration_endpoint"],
           "tokenAuthMethods" =>
             meta["token_endpoint_auth_methods_supported"]
             |> List.wrap()
             |> Enum.filter(&is_binary/1),
           "codeChallengeMethods" =>
             meta["code_challenge_methods_supported"] |> List.wrap() |> Enum.filter(&is_binary/1)
         }}
      else
        {:error, "Metadata OAuth tidak lengkap (authorization/token endpoint)."}
      end
    end
  end

  defp register_dynamic(endpoint, redirect_uri) do
    payload = %{
      "client_name" => "Anticeil Atlas",
      "redirect_uris" => [redirect_uri],
      "grant_types" => ["authorization_code", "refresh_token"],
      "response_types" => ["code"],
      "token_endpoint_auth_method" => "none"
    }

    with {:ok, safe_url} <- McpClient.validate_url(endpoint) do
      options =
        [
          json: payload,
          headers: [{"accept", "application/json"}],
          retry: false,
          redirect: false,
          receive_timeout: @timeout
        ] ++ http_options()

      case Req.post(safe_url, options) do
        {:ok, %{status: status, body: body}} when status in 200..299 ->
          case decode_map(body) do
            {:ok, %{"client_id" => client_id} = map}
            when is_binary(client_id) and client_id != "" ->
              {:ok,
               %{
                 "clientId" => client_id,
                 "clientSecret" => to_string(map["client_secret"] || ""),
                 "tokenAuthMethod" => "none"
               }}

            _ ->
              {:error, "Registrasi client OAuth gagal: respons tidak berisi client_id."}
          end

        {:ok, %{status: status, body: body}} ->
          {:error, "Registrasi client OAuth HTTP #{status}: #{error_text(body)}"}

        {:error, error} ->
          {:error, Exception.message(error)}
      end
    end
  end

  defp token_request(endpoint, form, client_id, client_secret, auth_method) do
    with {:ok, safe_url} <- McpClient.validate_url(endpoint) do
      {headers, form} = apply_client_auth(form, client_id, client_secret, auth_method)

      options =
        [
          form: form,
          headers: [{"accept", "application/json"}] ++ headers,
          retry: false,
          redirect: false,
          receive_timeout: @timeout
        ] ++ http_options()

      case Req.post(safe_url, options) do
        {:ok, %{status: status, body: body}} when status in 200..299 ->
          parse_token(body)

        {:ok, %{status: status, body: body}} ->
          {:error, "OAuth token HTTP #{status}: #{error_text(body)}"}

        {:error, error} ->
          {:error, Exception.message(error)}
      end
    end
  end

  defp parse_token(body) do
    case decode_map(body) do
      {:ok, %{"access_token" => access} = map} when is_binary(access) and access != "" ->
        expires_at =
          case map["expires_in"] do
            seconds when is_number(seconds) ->
              System.system_time(:millisecond) + trunc(seconds * 1000)

            _ ->
              nil
          end

        {:ok,
         %{
           "accessToken" => access,
           "refreshToken" => if(is_binary(map["refresh_token"]), do: map["refresh_token"]),
           "expiresAt" => expires_at,
           "scope" => map["scope"]
         }}

      {:ok, map} ->
        {:error,
         to_string(map["error_description"] || map["error"] || "Token OAuth tidak valid.")}

      :error ->
        {:error, "Respons token OAuth tidak valid."}
    end
  end

  defp apply_client_auth(form, _client_id, client_secret, _method)
       when client_secret in [nil, ""],
       do: {[], form}

  defp apply_client_auth(form, _client_id, client_secret, "client_secret_post"),
    do: {[], Map.put(form, "client_secret", client_secret)}

  defp apply_client_auth(form, client_id, client_secret, _method) do
    basic = Base.encode64("#{client_id}:#{client_secret}")
    {[{"authorization", "Basic #{basic}"}], form}
  end

  defp default_token_auth_method(_discovery, client_secret) when client_secret in [nil, ""],
    do: "none"

  defp default_token_auth_method(discovery, _client_secret) do
    methods = discovery["tokenAuthMethods"] || []

    if "client_secret_post" in methods and "client_secret_basic" not in methods do
      "client_secret_post"
    else
      "client_secret_basic"
    end
  end

  defp resource_metadata_candidates(url, explicit) do
    uri = URI.parse(url)
    origin = origin_of(url)
    path = String.trim_trailing(uri.path || "", "/")

    [
      explicit,
      if(path != "", do: "#{origin}/.well-known/oauth-protected-resource#{path}"),
      "#{origin}/.well-known/oauth-protected-resource"
    ]
    |> Enum.reject(&(&1 in [nil, ""]))
    |> Enum.uniq()
  end

  defp server_metadata_candidates(issuer) do
    uri = URI.parse(issuer)
    origin = origin_of(issuer)
    path = String.trim_trailing(uri.path || "", "/")
    suffix = if path in ["", "/"], do: "", else: path
    base = if suffix == "", do: origin, else: "#{origin}#{suffix}"

    [
      "#{origin}/.well-known/oauth-authorization-server#{suffix}",
      "#{origin}/.well-known/openid-configuration#{suffix}",
      "#{base}/.well-known/openid-configuration"
    ]
    |> Enum.uniq()
  end

  defp origin_of(url) do
    uri = URI.parse(to_string(url))

    port =
      cond do
        uri.port == nil -> ""
        uri.scheme == "https" and uri.port == 443 -> ""
        uri.scheme == "http" and uri.port == 80 -> ""
        true -> ":#{uri.port}"
      end

    "#{uri.scheme}://#{uri.host}#{port}"
  end

  defp first_json([], label), do: {:error, "Gagal mengambil #{label}."}

  defp first_json([url | rest], label) do
    case get_json(url) do
      {:ok, map} -> {:ok, map}
      {:error, _} -> first_json(rest, label)
    end
  end

  defp get_json(url) do
    with {:ok, safe_url} <- McpClient.validate_url(url) do
      options = [retry: false, redirect: false, receive_timeout: @timeout] ++ http_options()

      case Req.get(safe_url, options) do
        {:ok, %{status: status, body: body}} when status in 200..299 ->
          case decode_map(body) do
            {:ok, map} -> {:ok, map}
            :error -> {:error, "Respons OAuth bukan JSON yang valid."}
          end

        {:ok, %{status: status, body: body}} ->
          {:error, "OAuth HTTP #{status}: #{error_text(body)}"}

        {:error, error} ->
          {:error, Exception.message(error)}
      end
    end
  end

  defp decode_map(body) when is_map(body), do: {:ok, body}

  defp decode_map(body) when is_binary(body) do
    if byte_size(body) > @max_body_bytes do
      :error
    else
      case Jason.decode(body) do
        {:ok, map} when is_map(map) -> {:ok, map}
        _ -> :error
      end
    end
  end

  defp decode_map(_body), do: :error

  defp header_value(headers, name) when is_map(headers) do
    case Map.get(headers, name) do
      [value | _] -> value
      value when is_binary(value) -> value
      _ -> nil
    end
  end

  defp header_value(_headers, _name), do: nil

  defp auth_param(nil, _name), do: nil

  defp auth_param(header, name) do
    case Regex.run(~r/#{name}\s*=\s*"([^"]*)"/, header) do
      [_, value] -> value
      _ -> nil
    end
  end

  defp compact(map), do: Enum.reject(map, fn {_key, value} -> value in [nil, ""] end) |> Map.new()

  defp normalize_error(message) when is_binary(message), do: message
  defp normalize_error(message), do: to_string(message)

  defp error_text(body) when is_map(body) do
    to_string(
      body["error_description"] || body["error"] || body["message"] || Jason.encode!(body)
    )
  end

  defp error_text(body), do: body |> to_string() |> String.slice(0, 300)

  defp http_options do
    Application.get_env(:anticeil_chat_api, :mcp_http_options, [])
  end
end
