defmodule Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Config.Env
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Domain.Entities.GitHubConnector
  alias Anticeil.Features.Connectors.Domain.Errors.GithubError
  alias Anticeil.Features.Connectors.Domain.UseCases.{ExchangeGithubCode, RunGithubMcpAction}
  alias Anticeil.Features.Connectors.Presentation.Validators.GithubMcpValidator

  def status(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        connector = Kv.get("github_connector_#{user_id}", nil)
        connector = if is_map(connector), do: connector, else: %{}

        json(conn, %{
          configured: github_configured?(),
          connected: connector["accessToken"] not in [nil, ""],
          login: connector["login"] || nil,
          name: connector["name"] || nil,
          avatarUrl: connector["avatarUrl"] || nil,
          profileUrl:
            connector["htmlUrl"] ||
              if(connector["login"], do: "https://github.com/#{connector["login"]}", else: nil)
        })
    end
  end

  def authorize_init(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        if not github_configured?() do
          conn
          |> put_status(400)
          |> json(%{
            error: "GITHUB_OAUTH_NOT_CONFIGURED",
            message: "GitHub OAuth belum dikonfigurasi di server."
          })
        else
          raw_origin =
            (body["origin"] || List.first(get_req_header(conn, "origin")) || "")
            |> to_string()
            |> String.trim()

          client_origin = resolve_allowed_client_origin(raw_origin)
          init_ticket = :crypto.strong_rand_bytes(24) |> Base.encode16(case: :lower)

          Kv.set("github_oauth_init_#{init_ticket}", %{
            "userId" => user_id,
            "clientOrigin" => client_origin,
            "expiresAt" => System.system_time(:millisecond) + 90_000
          })

          json(conn, %{
            ticket: init_ticket,
            authorizeUrl:
              "/api/v1/connectors/github/authorize?ticket=#{URI.encode_www_form(init_ticket)}"
          })
        end
    end
  end

  def authorize(conn, params) do
    init_ticket = (params["ticket"] || "") |> to_string() |> String.trim()
    client_origin = resolve_allowed_client_origin(params["origin"])

    case resolve_authorize_identity(conn, init_ticket, client_origin) do
      {:error, conn} ->
        conn

      {:ok, user_id, client_origin} ->
        if not github_configured?() do
          err_payload =
            safe_json_for_inline_script(%{
              "type" => "ANTICEIL_GITHUB_ERROR",
              "error" => "GITHUB_OAUTH_NOT_CONFIGURED"
            })

          target_origin = safe_json_for_inline_script(client_origin)

          html(
            conn,
            400,
            """
            <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:360px"><h3>GitHub OAuth Belum Dikonfigurasi</h3><p style="color:#a1a1aa;font-size:13px">GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET belum tersedia di server.</p><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage(#{err_payload});window.opener?.postMessage(#{err_payload},#{target_origin});}catch(e){}</script></div></body></html>
            """
          )
        else
          redirect_uri = resolve_github_callback_url(conn, client_origin)
          state = :crypto.strong_rand_bytes(16) |> Base.encode16(case: :lower)
          now = System.system_time(:millisecond)

          Kv.set("github_oauth_state_#{state}", %{
            "userId" => user_id,
            "redirectUri" => redirect_uri,
            "clientOrigin" => client_origin,
            "createdAt" => now,
            "expiresAt" => now + 10 * 60_000
          })

          query =
            URI.encode_query(%{
              "client_id" => Env.github_client_id(),
              "redirect_uri" => redirect_uri,
              "scope" => "repo read:user user:email",
              "state" => state
            })

          conn |> redirect(external: "https://github.com/login/oauth/authorize?#{query}")
        end
    end
  end

  def callback(conn, params) do
    code = params["code"]
    state = params["state"]
    error = params["error"]

    state_key = if state, do: "github_oauth_state_#{state}", else: ""
    state_data = if state_key != "", do: Kv.get(state_key, nil), else: nil
    if state_key != "", do: Kv.set(state_key, nil)

    target_origin =
      resolve_allowed_client_origin(is_map(state_data) && state_data["clientOrigin"])

    target_origin_literal = safe_json_for_inline_script(target_origin)

    cond do
      error not in [nil, ""] ->
        err_payload =
          safe_json_for_inline_script(%{
            "type" => "ANTICEIL_GITHUB_ERROR",
            "error" => to_string(error)
          })

        html(
          conn,
          200,
          """
          <html><body><script>try{new BroadcastChannel('anticeil_github_oauth').postMessage(#{err_payload});window.opener?.postMessage(#{err_payload},#{target_origin_literal});}catch(e){}window.close();</script><p>OAuth dibatalkan: #{escape_html_text(to_string(error))}</p></body></html>
          """
        )

      not is_map(state_data) or state_data["userId"] in [nil, ""] or code in [nil, ""] or
          not github_configured?() ->
        html(
          conn,
          400,
          "<html><body><p>State atau kode OAuth GitHub tidak valid atau telah kedaluwarsa.</p></body></html>"
        )

      is_number(state_data["expiresAt"]) and
          System.system_time(:millisecond) > state_data["expiresAt"] ->
        html(
          conn,
          400,
          "<html><body><p>State atau kode OAuth GitHub tidak valid atau telah kedaluwarsa.</p></body></html>"
        )

      true ->
        user_id = to_string(state_data["userId"])

        redirect_uri =
          state_data["redirectUri"] || resolve_github_callback_url(conn, target_origin)

        try do
          {:ok, connector} = ExchangeGithubCode.execute(code, redirect_uri)
          gh = GitHubConnector.to_map(connector)

          Kv.set(
            "github_connector_#{user_id}",
            Map.put(gh, "connectedAt", DateTime.utc_now() |> DateTime.to_iso8601())
          )

          upsert_community_connector(user_id, gh)

          payload =
            safe_json_for_inline_script(%{
              "type" => "ANTICEIL_GITHUB_CONNECTED",
              "userId" => user_id,
              "login" => gh["login"] || "",
              "name" => gh["name"] || gh["login"] || "",
              "avatarUrl" => gh["avatarUrl"] || nil,
              "profileUrl" => gh["htmlUrl"] || "https://github.com/#{gh["login"] || ""}"
            })

          html(
            conn,
            200,
            """
            <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>GitHub Terhubung (@#{escape_html_text(to_string(gh["login"] || ""))})</h3><p style="color:#a1a1aa;font-size:13px">Jendela ini akan tertutup otomatis...</p></div><script>try{const payload=#{payload};try{new BroadcastChannel('anticeil_github_oauth').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,#{target_origin_literal});}catch(e){}}catch(e){}setTimeout(()=>window.close(),350);</script></body></html>
            """
          )
        rescue
          error ->
            err_payload =
              safe_json_for_inline_script(%{
                "type" => "ANTICEIL_GITHUB_ERROR",
                "error" => Exception.message(error)
              })

            html(
              conn,
              500,
              """
              <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>Gagal Menghubungkan GitHub</h3><p style="color:#f87171;font-size:13px">#{escape_html_text(Exception.message(error))}</p></div><script>try{const payload=#{err_payload};new BroadcastChannel('anticeil_github_oauth').postMessage(payload);window.opener?.postMessage(payload,#{target_origin_literal});}catch(e){}</script></body></html>
              """
            )
        end
    end
  end

  def disconnect(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        Kv.set("github_connector_#{user_id}", nil)
        remove_community_connector(user_id)
        json(conn, %{success: true})
    end
  end

  def mcp(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        connector = Kv.get("github_connector_#{user_id}", nil)
        connector = if is_map(connector), do: connector, else: %{}

        if connector["accessToken"] in [nil, ""] do
          conn
          |> put_status(401)
          |> json(%{error: "GITHUB_NOT_CONNECTED", message: "Akun GitHub belum terhubung."})
        else
          {:ok, body} = GithubMcpValidator.validate(body)

          case RunGithubMcpAction.execute(connector["accessToken"], body) do
            {:ok, data} ->
              json(conn, %{success: true, action: body["action"] || "list_repos", data: data})

            {:error, %GithubError{} = error} ->
              conn
              |> put_status(error.status || 500)
              |> json(%{
                error: "GITHUB_MCP_ERROR",
                message: error.message || "Gagal menjalankan tool GitHub"
              })

            {:error, _error} ->
              conn
              |> put_status(500)
              |> json(%{error: "GITHUB_MCP_ERROR", message: "Gagal menjalankan tool GitHub"})
          end
        end
    end
  end

  defp resolve_authorize_identity(conn, init_ticket, client_origin) do
    if init_ticket != "" do
      init_key = "github_oauth_init_#{init_ticket}"
      ticket_data = Kv.get(init_key, nil)
      Kv.set(init_key, nil)

      expires_at = is_map(ticket_data) && ticket_data["expiresAt"]
      now = System.system_time(:millisecond)

      if not is_map(ticket_data) or ticket_data["userId"] in [nil, ""] or
           not is_number(expires_at) or now > expires_at do
        {:error,
         html(
           conn,
           401,
           "<html><body><p>Sesi OAuth GitHub tidak valid atau telah kedaluwarsa.</p></body></html>"
         )}
      else
        {:ok, to_string(ticket_data["userId"]),
         resolve_allowed_client_origin(ticket_data["clientOrigin"])}
      end
    else
      auth_user_id = principal_user_id(conn.assigns[:principal])

      if auth_user_id == "" or auth_user_id == "default-user" do
        {:error,
         html(
           conn,
           401,
           "<html><body><p>Autentikasi diperlukan untuk menghubungkan GitHub.</p></body></html>"
         )}
      else
        {:ok, auth_user_id, client_origin}
      end
    end
  end

  defp github_configured? do
    Env.github_client_id() != "" and Env.github_client_secret() != ""
  end

  defp resolve_allowed_client_origin(raw_origin) do
    candidate = raw_origin |> to_string() |> String.trim() |> String.replace(~r/\/+$/, "")

    origin =
      if candidate != "" and Env.is_allowed_origin(candidate) do
        origin_of(candidate)
      end

    origin ||
      if Env.oauth_redirect_base_url() != "",
        do: Env.oauth_redirect_base_url(),
        else: Env.frontend_url()
  end

  defp origin_of(candidate) do
    uri = URI.parse(candidate)

    cond do
      uri.scheme == nil or uri.host == nil ->
        nil

      true ->
        port = uri.port

        default_port =
          (uri.scheme == "https" and port == 443) or (uri.scheme == "http" and port == 80)

        if default_port or port == nil do
          "#{uri.scheme}://#{uri.host}"
        else
          "#{uri.scheme}://#{uri.host}:#{port}"
        end
    end
  rescue
    _ -> nil
  end

  defp resolve_github_callback_url(conn, explicit_origin) do
    explicit = System.get_env("GITHUB_CALLBACK_URL") || ""

    cond do
      String.trim(explicit) != "" ->
        explicit

      true ->
        origin_param =
          (explicit_origin || List.first(get_req_header(conn, "origin")) || "")
          |> to_string()
          |> String.trim()
          |> String.replace(~r/\/+$/, "")

        cond do
          origin_param != "" and Env.is_allowed_origin(origin_param) ->
            case origin_of(origin_param) do
              nil -> forwarded_callback_or_default(conn)
              origin -> "#{origin}/api/v1/connectors/github/callback"
            end

          true ->
            forwarded_callback_or_default(conn)
        end
    end
  end

  defp forwarded_callback_or_default(conn) do
    forwarded_host =
      List.first(get_req_header(conn, "x-forwarded-host")) ||
        List.first(get_req_header(conn, "host"))

    if forwarded_host do
      host = forwarded_host |> String.split(",") |> List.first() |> String.trim()
      raw_proto = List.first(get_req_header(conn, "x-forwarded-proto")) || ""
      proto_raw = raw_proto |> String.split(",") |> List.first() |> String.trim()
      is_local = String.starts_with?(host, "localhost") or String.starts_with?(host, "127.0.0.1")
      proto = if proto_raw == "https", do: "https", else: if(is_local, do: "http", else: "https")
      candidate_origin = "#{proto}://#{host}"

      if Env.is_allowed_origin(candidate_origin) do
        "#{candidate_origin}/api/v1/connectors/github/callback"
      else
        Env.github_callback_url()
      end
    else
      Env.github_callback_url()
    end
  end

  defp upsert_community_connector(user_id, gh) do
    if user_id not in ["", "default-user"] do
      key = "community_connectors_#{user_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []

      entry = %{
        "id" => "conn_github_#{user_id}",
        "platformId" => "github",
        "platformName" => "GitHub",
        "icon" => "github",
        "accountName" => gh["login"],
        "displayName" => gh["name"] || gh["login"],
        "profileUrl" => gh["htmlUrl"] || "https://github.com/#{gh["login"]}",
        "avatarUrl" => gh["avatarUrl"] || nil,
        "bio" => gh["bio"] || nil,
        "publicRepos" => gh["publicRepos"],
        "displayOnProfile" => true,
        "displayStatus" => true,
        "verified" => true,
        "oauthConnected" => true,
        "connectedAt" => DateTime.utc_now() |> DateTime.to_iso8601()
      }

      filtered = Enum.reject(list, fn c -> is_map(c) and c["platformId"] == "github" end)
      Kv.set(key, [entry | filtered])
    end
  end

  defp remove_community_connector(user_id) do
    if user_id not in ["", "default-user"] do
      key = "community_connectors_#{user_id}"

      case Kv.get(key, []) do
        list when is_list(list) ->
          Kv.set(key, Enum.reject(list, fn c -> is_map(c) and c["platformId"] == "github" end))

        _ ->
          :ok
      end
    end
  end

  defp escape_html_text(value) do
    value
    |> to_string()
    |> String.replace("&", "&amp;")
    |> String.replace("<", "&lt;")
    |> String.replace(">", "&gt;")
    |> String.replace("\"", "&quot;")
    |> String.replace("'", "&#39;")
  end

  defp safe_json_for_inline_script(data) do
    data
    |> Jason.encode!()
    |> String.replace("<", "\\u003c")
    |> String.replace(">", "\\u003e")
    |> String.replace("&", "\\u0026")
    |> String.replace("\u2028", "\\u2028")
    |> String.replace("\u2029", "\\u2029")
  end

  defp html(conn, status, body) do
    conn
    |> put_resp_content_type("text/html")
    |> send_resp(status, body)
  end
end
