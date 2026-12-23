defmodule Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController do
  use AnticeilWeb, :controller

  alias Anticeil.Core.Principal
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Features.Mcp.Domain.{McpOAuthServer, McpOrigin}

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
    origin = McpOrigin.from_conn(conn)

    json(conn, %{
      "resource" => origin,
      "authorization_servers" => [origin],
      "scopes_supported" => ApiKeys.known_scopes(),
      "bearer_methods_supported" => ["header"]
    })
  end

  def authorization_server_metadata(conn, _params) do
    origin = McpOrigin.from_conn(conn)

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
    client = McpOAuthServer.resolve_client(client_id)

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
        cond do
          conn.method == "POST" ->
            case principal_from(conn, params) do
              %{} = principal ->
                approve_with_choices(conn, principal, params)

              nil ->
                consent_page(conn, client, params, "API key tidak valid.", nil)
            end

          conn.assigns[:auth_source] == :header ->
            case principal_from(conn, params) do
              %{} = principal -> approve(conn, principal, params, requested_scopes(params))
              nil -> consent_page(conn, client, params, nil, nil)
            end

          true ->
            consent_page(conn, client, params, nil, conn.assigns[:principal])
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
        active_principal(conn.assigns[:principal])
    end
  end

  defp active_principal(%{} = principal), do: Principal.verify_principal_active(principal)
  defp active_principal(_principal), do: nil

  defp approve_with_choices(conn, principal, params) do
    requested = requested_scopes(params)

    checked =
      params["approved_scope"]
      |> List.wrap()
      |> Enum.filter(&is_binary/1)

    approved = Enum.filter(requested, &(&1 in checked))

    if approved == [] do
      consent_page(
        conn,
        McpOAuthServer.resolve_client(to_string(params["client_id"])),
        params,
        "Pilih minimal satu izin.",
        principal
      )
    else
      approve(conn, principal, params, approved)
    end
  end

  defp requested_scopes(params), do: McpOAuthServer.validate_scope(params["scope"])

  defp approve(conn, principal, params, scopes) do
    user_id = to_string(principal["id"] || principal["sub"] || "")

    code =
      McpOAuthServer.issue_code(
        user_id,
        to_string(params["client_id"]),
        to_string(params["redirect_uri"]),
        to_string(params["code_challenge"]),
        scopes,
        params["resource"]
      )

    query = %{"code" => code}

    query =
      if params["state"] in [nil, ""],
        do: query,
        else: Map.put(query, "state", to_string(params["state"]))

    redirect(conn, external: append_query(params["redirect_uri"], query))
  end

  defp consent_page(conn, client, params, error, authenticated_principal) do
    origin = McpOrigin.from_conn(conn)
    scopes = requested_scopes(params)
    default_checked = default_checked(scopes)
    csrf = conn.cookies["anticeil_csrf"] || ""

    hidden =
      @form_fields
      |> Enum.map(fn field ->
        value = to_string(params[field] || "")
        ~s|<input type="hidden" name="#{field}" value="#{escape_html(value)}">|
      end)
      |> Enum.join()

    csrf_hidden =
      if csrf == "",
        do: "",
        else: ~s|<input type="hidden" name="csrf_token" value="#{escape_html(csrf)}">|

    identity_field =
      if authenticated_principal do
        ~s|<p class="identity">Login sebagai <strong>#{escape_html(authenticated_principal["email"] || authenticated_principal["id"] || "")}</strong></p>|
      else
        ~s|<label class="field-label" for="api_key">API key Anticeil</label><input class="field" id="api_key" type="password" name="api_key" placeholder="atc_..." autofocus>|
      end

    error_html =
      if error,
        do: ~s|<p class="error">#{escape_html(error)}</p>|,
        else: ""

    checkboxes =
      scopes
      |> grouped_scopes()
      |> Enum.map_join("", fn group ->
        items =
          Enum.map_join(group.scopes, "", fn scope ->
            checked = if scope in default_checked, do: " checked", else: ""

            ~s|<label class="scope"><input type="checkbox" name="approved_scope[]" value="#{escape_html(scope)}"#{checked}><span><strong>#{escape_html(scope_label(scope))}</strong><small>#{escape_html(scope)}</small></span></label>|
          end)

        open = if Enum.any?(group.scopes, &(&1 in default_checked)), do: " open", else: ""

        """
        <details class="scope-group"#{open}>
          <summary>
            <span class="scope-group-title">#{escape_html(group.title)}</span>
            <span class="scope-group-count">#{length(group.scopes)}</span>
          </summary>
          <p class="scope-group-hint">#{escape_html(group.hint)}</p>
          #{items}
        </details>
        """
      end)

    client_name =
      if is_map(client) and client["clientName"] not in [nil, ""],
        do: client["clientName"],
        else: "Aplikasi MCP"

    html(conn, 200, """
    <!doctype html>
    <html lang="id">
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>Hubungkan #{escape_html(client_name)} - Anticeil</title>
      <style>#{consent_styles()}</style>
    </head>
    <body>
      <main class="card">
        <div class="brand"><img src="#{escape_html(origin)}/logo.svg" alt="" onerror="this.style.display='none'"><span>Anticeil</span></div>
        <h1>Hubungkan #{escape_html(client_name)}</h1>
        <p class="sub">Pilih izin yang kamu berikan. Aplikasi hanya bisa memakai yang kamu centang.</p>
        #{error_html}
        <form method="post" action="/api/v1/mcp/oauth/authorize">
          #{hidden}
          #{csrf_hidden}
          <div class="scopes">#{checkboxes}</div>
          #{identity_field}
          <button class="primary" type="submit">Hubungkan</button>
        </form>
        <p class="footer">Key dibuat di Settings → Account → API Keys pada aplikasi Anticeil.</p>
      </main>
    </body>
    </html>
    """)
  end

  defp consent_styles do
    """
    :root { color-scheme: dark; --bg:#09090b; --card:#111113; --border:#27272a; --fg:#fafafa; --muted:#a1a1aa; --faint:#52525b; }
    * { box-sizing: border-box; }
    body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px; background:radial-gradient(1200px 600px at 50% -10%, #18181b 0%, var(--bg) 55%); color:var(--fg); font-family:'Inter', ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif; -webkit-font-smoothing:antialiased; }
    .card { width:100%; max-width:440px; background:var(--card); border:1px solid var(--border); border-radius:20px; padding:24px; box-shadow:0 24px 60px rgba(0,0,0,.45); }
    .brand { display:flex; align-items:center; gap:10px; margin-bottom:18px; }
    .brand img { width:28px; height:28px; border-radius:8px; }
    .brand span { font-size:13px; font-weight:700; letter-spacing:.02em; }
    h1 { font-size:18px; line-height:1.3; margin:0 0 6px; font-weight:700; }
    .sub { margin:0 0 18px; font-size:13px; line-height:1.5; color:var(--muted); }
    .scopes { display:flex; flex-direction:column; gap:8px; margin:0 0 18px; }
    .scope-group { border:1px solid var(--border); border-radius:14px; overflow:hidden; background:rgba(255,255,255,.015); }
    .scope-group summary { display:flex; align-items:center; gap:8px; padding:11px 12px; cursor:pointer; list-style:none; font-size:12.5px; font-weight:700; }
    .scope-group summary::-webkit-details-marker { display:none; }
    .scope-group summary::before { content:'\25B8'; color:var(--muted); font-size:11px; transition:transform .15s ease; }
    .scope-group[open] summary::before { transform:rotate(90deg); }
    .scope-group-title { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .scope-group-count { margin-left:auto; flex-shrink:0; font-size:11px; font-weight:600; color:var(--muted); background:rgba(255,255,255,.06); border-radius:999px; padding:1px 7px; }
    .scope-group-hint { margin:0; padding:0 12px 8px 30px; font-size:11.5px; line-height:1.5; color:var(--muted); }
    .scope { display:flex; gap:10px; align-items:flex-start; padding:10px 12px 10px 30px; cursor:pointer; transition:background .15s ease; border-top:1px solid rgba(255,255,255,.04); }
    .scope:hover { background:rgba(255,255,255,.03); }
    .scope input { margin-top:2px; accent-color:#fff; }
    .scope strong { display:block; font-size:12.5px; font-weight:600; }
    .scope small { display:block; font-size:11.5px; color:var(--muted); font-family:ui-monospace, 'Cascadia Code', Consolas, monospace; }
    .field-label { display:block; font-size:11px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; color:var(--muted); margin-bottom:6px; }
    .field { width:100%; padding:10px 12px; margin-bottom:14px; border-radius:10px; border:1px solid var(--border); background:#18181b; color:var(--fg); font-size:13px; outline:none; }
    .field:focus { border-color:#52525b; }
    .identity { font-size:12px; color:var(--muted); margin:0 0 14px; }
    .identity strong { color:var(--fg); font-weight:600; }
    .error { margin:0 0 14px; padding:10px 12px; border-radius:10px; background:rgba(248,113,113,.1); color:#f87171; font-size:12.5px; }
    button.primary { width:100%; padding:11px 14px; border:0; border-radius:10px; background:#fff; color:#09090b; font-size:13px; font-weight:700; cursor:pointer; transition:transform .06s ease, opacity .15s ease; }
    button.primary:hover { opacity:.9; }
    button.primary:active { transform:scale(.99); }
    .footer { margin:16px 0 0; font-size:11px; line-height:1.5; color:var(--faint); text-align:center; }
    """
  end

  defp default_checked(scopes) do
    reads = Enum.filter(scopes, &(&1 in ApiKeys.read_scopes()))
    if reads == [], do: scopes, else: reads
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

  @scope_labels %{
    "chat:read" => "Baca pesan dan thread",
    "chat:write" => "Kirim dan ubah pesan",
    "dm:read" => "Baca DM dan group DM",
    "dm:write" => "Kirim pesan DM dan group DM",
    "colonies:read" => "Baca colony dan channel",
    "notes:read" => "Baca catatan meeting",
    "notes:write" => "Membuat dan mengubah catatan meeting",
    "connectors:read" => "Baca data konektor (Gmail, Drive, dan lainnya)",
    "connectors:write" => "Mengubah data konektor",
    "flow:read" => "Baca Flow",
    "flow:write" => "Menjalankan dan mengubah Flow",
    "account:read" => "Baca profil akun",
    "*" => "Akses penuh ke akun"
  }

  @scope_groups [
    %{
      title: "Pesan & Colony",
      hint:
        "Membaca atau mengirim pesan, melihat colony dan channel, serta membaca profil akunmu.",
      scopes: ~w(chat:read chat:write colonies:read account:read)
    },
    %{
      title: "Catatan & Atlas",
      hint: "Membaca catatan meeting dan memori yang tersimpan.",
      scopes: ~w(notes:read)
    },
    %{
      title: "Konektor",
      hint:
        "Membaca data dari aplikasi yang terhubung (Gmail, Drive, Notion, dan lainnya), dan mengubahnya bila diizinkan.",
      scopes: ~w(connectors:read connectors:write)
    },
    %{
      title: "Flow",
      hint: "Membaca automasi Flow, dan menjalankan atau mengubahnya bila diizinkan.",
      scopes: ~w(flow:read flow:write)
    }
  ]

  defp grouped_scopes(scopes) do
    scopes = Enum.map(scopes, &to_string/1)

    grouped =
      @scope_groups
      |> Enum.map(fn group -> %{group | scopes: Enum.filter(group.scopes, &(&1 in scopes))} end)
      |> Enum.reject(&(&1.scopes == []))

    known = Enum.concat(Enum.map(grouped, & &1.scopes))
    extra = Enum.reject(scopes, &(&1 in known))

    if extra == [] do
      grouped
    else
      grouped ++
        [%{title: "Lainnya", hint: "Izin tambahan yang diminta aplikasi.", scopes: extra}]
    end
  end

  defp scope_label(scope), do: Map.get(@scope_labels, to_string(scope), to_string(scope))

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
