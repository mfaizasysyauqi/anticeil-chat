defmodule Anticeil.Core.Plugs.Auth do
  import Plug.Conn

  alias Anticeil.Core.Principal
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Features.Mcp.Domain.McpOAuthServer

  @token_cookie "anticeil_token"
  @csrf_cookie "anticeil_csrf"
  @safe_methods ["GET", "HEAD", "OPTIONS"]
  @csrf_exempt_prefixes ["/api/socket.io", "/socket.io"]
  @csrf_exempt_auth_suffixes [
    "/sign-in",
    "/sign-up",
    "/sign-out",
    "/verify-email",
    "/resend-verification",
    "/forgot-password",
    "/reset-password",
    "/federated/claim",
    "/native-handoff",
    "/session/exchange",
    "/qr/ticket"
  ]

  def init(opts), do: opts

  def call(conn, _opts) do
    conn = fetch_cookies(conn)

    case token_from_request(conn) do
      {token, source} ->
        case resolve_principal(token, source) do
          nil ->
            reject(conn)

          verified ->
            case Principal.verify_principal_active(verified) do
              nil ->
                reject(conn)

              active ->
                conn
                |> assign(:principal, active)
                |> assign(:auth_source, source)
                |> enforce_csrf(source)
            end
        end

      nil ->
        assign(conn, :principal, nil)
    end
  end

  defp resolve_principal(token, :header) do
    case ApiKeys.resolve(token) do
      %{} = principal ->
        principal

      nil ->
        case McpOAuthServer.resolve_access(token) do
          %{} = principal -> principal
          nil -> Principal.verify_jwt_token(token)
        end
    end
  end

  defp resolve_principal(token, _source), do: Principal.verify_jwt_token(token)

  defp token_from_request(conn) do
    case get_req_header(conn, "authorization") do
      ["Bearer " <> raw] ->
        token = String.trim(raw)
        if token == "", do: cookie_token(conn), else: {token, :header}

      _ ->
        cookie_token(conn)
    end
  end

  defp cookie_token(conn) do
    case conn.cookies[@token_cookie] do
      token when is_binary(token) and token != "" -> {token, :cookie}
      _ -> nil
    end
  end

  defp reject(conn) do
    conn
    |> assign(:principal, nil)
    |> assign(:auth_rejected, true)
  end

  defp enforce_csrf(conn, :header), do: conn

  defp enforce_csrf(conn, :cookie) do
    if conn.method in @safe_methods or csrf_exempt?(conn.request_path) do
      conn
    else
      header = get_req_header(conn, "x-csrf-token") |> List.first()
      header = if header in [nil, ""], do: form_csrf(conn), else: header
      cookie = conn.cookies[@csrf_cookie]

      if valid_csrf?(header, cookie) do
        conn
      else
        conn
        |> put_resp_content_type("application/json")
        |> send_resp(403, Jason.encode!(%{message: "CSRF token tidak valid."}))
        |> halt()
      end
    end
  end

  defp valid_csrf?(nil, _cookie), do: false
  defp valid_csrf?(_header, nil), do: false

  defp valid_csrf?(header, cookie) do
    byte_size(header) == byte_size(cookie) and :crypto.hash_equals(header, cookie)
  end

  defp csrf_exempt?(path) do
    Enum.any?(@csrf_exempt_prefixes, &String.starts_with?(path, &1)) or
      (String.starts_with?(path, ["/api/v1/authn/", "/api/v1/authentication/"]) and
         Enum.any?(@csrf_exempt_auth_suffixes, &String.ends_with?(path, &1)))
  end

  defp form_csrf(conn) do
    case conn.body_params do
      %{"csrf_token" => token} when is_binary(token) -> token
      _ -> nil
    end
  end
end
