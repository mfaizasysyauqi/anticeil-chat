defmodule Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController do
  use AnticeilWeb, :controller

  alias Anticeil.Config.Env
  alias Anticeil.Core.Principal
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Features.Mcp.Domain.McpOAuthServer

  @form_fields [
    "client_id",
    "redirect_uri",
    "response_type",
    "code_challenge",
    "code_challenge_method",
    "state",
    "scope",
    "resource"
  ]

  def protected_resource_metadata(conn, _params) do
    origin = origin(conn)

    json(conn, %{
      "resource" => origin,
      "authorization_servers" => [origin],
      "scopes_supported" => ApiKeys.known_scopes(),
      "bearer_methods_supported" => ["header"]
    })
  end

  def authorization_server_metadata(conn, _params) do
    origin = origin(conn)

    json(conn, %{
      "issuer" => origin,
      "authorization_endpoint" => "#{origin}/api/v1/mcp/oauth/authorize",
      "token_endpoint" => "#{origin}/api/v1/mcp/oauth/token",
      "registration_endpoint" => "#{origin}/api/v1/mcp/oauth/register",
      "revocation_endpoint" => "#{origin}/api/v1/mcp/oauth/revoke",
      "response_types_supported" => ["code"],
      "grant_types_supported" => ["authorization_code", "refresh_token"],
      "code_challenge_methods_supported" => ["S256"],
      "token_endpoint_auth_methods_supported" => ["none"],
      "scopes_supported" => ApiKeys.known_scopes()
    })
  end

  def register(conn, body) do
    case McpOAuthServer.register_client(body) do
      {:ok, client} ->
        conn
        |> put_status(201)
        |> json(%{
          "client_id" => client["clientId"],
          "client_name" => client["clientName"],
          "redirect_uris" => client["redirectUris"],
          "token_endpoint_auth_method" => "none",
          "grant_types" => ["authorization_code", "refresh_token"],
          "response_types" => ["code"]
        })

      {:error, message} ->
        conn
        |> put_status(400)
        |> json(%{"error" => "invalid_client_metadata", "error_description" => message})
    end
  end

  def authorize(conn, params) do
    client_id = to_string(params["client_id"] || "")
    redirect_uri = to_string(params["redirect_uri"] || "")
    client = McpOAuthServer.get_client(client_id)

    cond do
      client == nil ->
        oauth_page(conn, 400, "Client OAuth tidak dikenal.")

      not McpOAuthServer.validate_redirect(client, redirect_uri) ->
        oauth_page(conn, 400, "redirect_uri tidak terdaftar untuk client ini.")

      params["response_type"] != "code" ->
        redirect_error(conn, redirect_uri, "unsupported_response_type", params)

      not valid_challenge?(params["code_challenge"]) ->
        redirect_error(conn, redirect_uri, "invalid_request", params, "PKCE S256 wajib.")

      true ->
        case principal_from(conn, params) do
          %{} = principal -> approve(conn, principal, params)
          nil -> consent_page(conn, client, params, nil)
        end
    end
  end

  def token(conn, params) do
    case to_string(params["grant_type"] || "") do
      "authorization_code" -> exchange_code(conn, params)
      "refresh_token" -> refresh_token(conn, params)
      _ -> token_error(conn, "unsupported_grant_type")
    end
  end

  def revoke(conn, params) do
    McpOAuthServer.revoke(params["token"])
    send_resp(conn, 200, "")
  end

  defp exchange_code(conn, params) do
    with {:ok, data} <- McpOAuthServer.consume_code(params["code"]),
         true <- to_string(params["client_id"] || "") == data["clientId"],
         true <- to_string(params["redirect_uri"] || "") == data["redirectUri"],
         true <-
           McpOAuthServer.verify_pkce(
             data["codeChallenge"],
             to_string(params["code_verifier"] || "")
           ) do
      json(
        conn,
        McpOAuthServer.issue_tokens(
          data["userId"],
          data["clientId"],
          data["scope"],
          data["resource"]
        )
      )
    else
      _ -> token_error(conn, "invalid_grant")
    end
  end

  defp refresh_token(conn, params) do
    case McpOAuthServer.refresh(params["refresh_token"]) do
      {:ok, tokens} -> json(conn, tokens)
      {:error, error} -> token_error(conn, error)
    end
  end

  defp principal_from(conn, params) do
    case params["api_key"] do
      api_key when is_binary(api_key) and api_key != "" ->
        api_key |> ApiKeys.resolve() |> active_principal()

      _ ->
        if conn.method == "GET", do: active_principal(conn.assigns[:principal]), else: nil
    end
  end

  defp active_principal(%{} = principal), do: Principal.verify_principal_active(principal)
  defp active_principal(_principal), do: nil

  defp approve(conn, principal, params) do
    user_id = to_string(principal["id"] || principal["sub"] || "")

    code =
      McpOAuthServer.issue_code(
        user_id,
        to_string(params["client_id"]),
        to_string(params["redirect_uri"]),
        to_string(params["code_challenge"]),
        McpOAuthServer.validate_scope(params["scope"]),
        params["resource"]
      )

    query = %{"code" => code}

    query =
      if params["state"] in [nil, ""],
        do: query,
        else: Map.put(query, "state", to_string(params["state"]))

    redirect(conn, external: append_query(params["redirect_uri"], query))
  end

  defp consent_page(conn, client, params, error) do
    hidden =
      @form_fields
      |> Enum.map(fn field ->
        value = to_string(params[field] || "")
        ~s|<input type="hidden" name="#{field}" value="#{escape_html(value)}">|
      end)
      |> Enum.join()

    error_html =
      if error,
        do: ~s|<p style="color:#f87171;font-size:13px">#{escape_html(error)}</p>|,
        else: ""

    scope = to_string(params["scope"] || "")

    html(conn, 200, """
    <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0"><div style="max-width:420px;width:100%"><h3>Hubungkan #{escape_html(client["clientName"])} ke Anticeil</h3><p style="color:#a1a1aa;font-size:13px">Aplikasi meminta akses: #{escape_html(scope_label(scope))}</p>#{error_html}<form method="post" action="/api/v1/mcp/oauth/authorize">#{hidden}<label style="font-size:12px;font-weight:600">API key Anticeil</label><input type="password" name="api_key" placeholder="atc_..." autofocus style="width:100%;margin:6px 0 12px;padding:8px;border-radius:8px;border:1px solid #27272a;background:#18181b;color:#fff"><button type="submit" style="width:100%;padding:8px;border-radius:8px;border:0;background:#fff;color:#000;font-weight:700;cursor:pointer">Hubungkan</button></form><p style="color:#52525b;font-size:11px">Key dibuat di Settings → Account → API Keys pada aplikasi Anticeil.</p></div></body></html>
    """)
  end

  defp oauth_page(conn, status, message) do
    html(conn, status, """
    <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:420px"><h3>Otorisasi Gagal</h3><p style="color:#a1a1aa;font-size:13px">#{escape_html(message)}</p></div></body></html>
    """)
  end

  defp redirect_error(conn, redirect_uri, error, params, description \\ nil) do
    query = %{"error" => error}

    query =
      if params["state"] in [nil, ""],
        do: query,
        else: Map.put(query, "state", to_string(params["state"]))

    query = if description, do: Map.put(query, "error_description", description), else: query

    redirect(conn, external: append_query(redirect_uri, query))
  end

  defp token_error(conn, error) do
    conn
    |> put_status(400)
    |> json(%{"error" => error})
  end

  defp valid_challenge?(challenge) when is_binary(challenge) do
    String.length(challenge) >= 43 and String.length(challenge) <= 128
  end

  defp valid_challenge?(_challenge), do: false

  defp append_query(uri, query) do
    separator = if String.contains?(uri, "?"), do: "&", else: "?"
    uri <> separator <> URI.encode_query(query)
  end

  defp scope_label(""), do: "akses baca default"

  defp scope_label(scope) do
    if "*" in String.split(scope, " "), do: "akses penuh ke akun", else: scope
  end

  defp origin(conn) do
    configured = String.trim(System.get_env("MCP_OAUTH_ISSUER") || "")

    if configured != "" do
      String.replace(configured, ~r/\/+$/, "")
    else
      forwarded_host = List.first(get_req_header(conn, "x-forwarded-host"))
      host_header = List.first(get_req_header(conn, "host"))

      host =
        (forwarded_host || host_header || to_string(conn.host))
        |> to_string()
        |> String.split(",")
        |> List.first()
        |> String.trim()

      proto =
        case List.first(get_req_header(conn, "x-forwarded-proto")) do
          "https" <> _ -> "https"
          "http" <> _ -> "http"
          _ -> to_string(conn.scheme)
        end

      if host == "", do: Env.frontend_url(), else: "#{proto}://#{host}"
    end
  end

  defp escape_html(value) do
    value
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
    |> String.replace("'", "&#39;")
  end

  defp html(conn, status, body) do
    conn
    |> put_resp_content_type("text/html")
    |> send_resp(status, body)
  end
end
