defmodule Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Config.Env
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.Clients.{
    CalendarClient,
    DriveClient,
    GmailClient,
    NotionClient,
    TwitchClient,
    YouTubeClient
  }

  @broadcast_channel "anticeil_creator_oauth"

  def status(conn, %{"provider" => provider}) do
    with {:ok, provider} <- validate_provider(conn, provider),
         {:ok, user_id, conn} <- require_auth_user_id(conn) do
      connector = get_connector(provider, user_id)
      connected = connector["accessToken"] not in [nil, ""]

      json(conn, %{
        provider: provider,
        configured: configured?(provider),
        connected: connected,
        accountName: if(connected, do: connector["accountName"], else: nil),
        displayName: if(connected, do: connector["displayName"], else: nil),
        avatarUrl: if(connected, do: connector["avatarUrl"], else: nil),
        profileUrl: if(connected, do: connector["profileUrl"], else: nil),
        accountId: if(connected, do: connector["accountId"], else: nil),
        scope: if(connected, do: connector["scope"], else: nil)
      })
    else
      {:error, conn} -> conn
    end
  end

  def authorize_init(conn, %{"provider" => provider} = body) do
    with {:ok, provider} <- validate_provider(conn, provider),
         {:ok, user_id, conn} <- require_auth_user_id(conn) do
      if not configured?(provider) do
        conn
        |> put_status(400)
        |> json(%{
          error: "#{provider}_OAUTH_NOT_CONFIGURED",
          message: "#{platform_name(provider)} OAuth belum dikonfigurasi di server."
        })
      else
        raw_origin =
          (body["origin"] || List.first(get_req_header(conn, "origin")) || "")
          |> to_string()
          |> String.trim()

        client_origin = resolve_allowed_client_origin(raw_origin)
        init_ticket = :crypto.strong_rand_bytes(24) |> Base.encode16(case: :lower)

        Kv.set("creator_oauth_init_#{init_ticket}", %{
          "userId" => user_id,
          "provider" => provider,
          "clientOrigin" => client_origin,
          "expiresAt" => System.system_time(:millisecond) + 90_000
        })

        json(conn, %{
          provider: provider,
          ticket: init_ticket,
          authorizeUrl:
            "/api/v1/connectors/creator/#{provider}/authorize?ticket=#{URI.encode_www_form(init_ticket)}"
        })
      end
    else
      {:error, conn} -> conn
    end
  end

  def authorize(conn, %{"provider" => provider} = params) do
    with {:ok, provider} <- validate_provider(conn, provider) do
      init_ticket = (params["ticket"] || "") |> to_string() |> String.trim()
      client_origin = resolve_allowed_client_origin(params["origin"])

      case resolve_authorize_identity(conn, provider, init_ticket, client_origin) do
        {:error, conn} ->
          conn

        {:ok, user_id, client_origin} ->
          if not configured?(provider) do
            render_error(
              conn,
              400,
              provider,
              "#{provider}_OAUTH_NOT_CONFIGURED",
              "#{platform_name(provider)} OAuth belum dikonfigurasi di server.",
              client_origin
            )
          else
            redirect_uri = resolve_creator_callback_url(conn, provider, client_origin)
            state = :crypto.strong_rand_bytes(16) |> Base.encode16(case: :lower)
            now = System.system_time(:millisecond)

            Kv.set("creator_oauth_state_#{state}", %{
              "userId" => user_id,
              "provider" => provider,
              "redirectUri" => redirect_uri,
              "clientOrigin" => client_origin,
              "createdAt" => now,
              "expiresAt" => now + 10 * 60_000
            })

            conn
            |> redirect(external: oauth_client(provider).authorize_url(state, redirect_uri))
          end
      end
    else
      {:error, conn} -> conn
    end
  end

  def callback(conn, %{"provider" => provider} = params) do
    with {:ok, provider} <- validate_provider(conn, provider) do
      code = params["code"]
      state = params["state"]
      error = params["error"]

      state_key = if state, do: "creator_oauth_state_#{state}", else: ""
      state_data = if state_key != "", do: Kv.get(state_key, nil), else: nil
      if state_key != "", do: Kv.set(state_key, nil)

      target_origin =
        resolve_allowed_client_origin(is_map(state_data) && state_data["clientOrigin"])

      cond do
        error not in [nil, ""] ->
          render_error(
            conn,
            200,
            provider,
            to_string(error),
            "OAuth dibatalkan: #{to_string(error)}",
            target_origin
          )

        not is_map(state_data) or state_data["userId"] in [nil, ""] or code in [nil, ""] or
          state_data["provider"] != provider or not configured?(provider) ->
          conn
          |> put_resp_content_type("text/html")
          |> send_resp(
            400,
            "<html><body><p>State atau kode OAuth #{platform_name(provider)} tidak valid atau telah kedaluwarsa.</p></body></html>"
          )

        is_number(state_data["expiresAt"]) and
            System.system_time(:millisecond) > state_data["expiresAt"] ->
          conn
          |> put_resp_content_type("text/html")
          |> send_resp(
            400,
            "<html><body><p>State atau kode OAuth #{platform_name(provider)} tidak valid atau telah kedaluwarsa.</p></body></html>"
          )

        true ->
          user_id = to_string(state_data["userId"])

          redirect_uri =
            state_data["redirectUri"] ||
              resolve_creator_callback_url(conn, provider, target_origin)

          try do
            connector = oauth_client(provider).exchange_oauth_code(code, redirect_uri)

            connector =
              Map.put(connector, "connectedAt", DateTime.utc_now() |> DateTime.to_iso8601())

            Kv.set("#{provider}_connector_#{user_id}", connector)
            upsert_community_connector(user_id, provider, connector)
            render_connected(conn, provider, connector, target_origin)
          rescue
            error ->
              render_error(
                conn,
                500,
                provider,
                Exception.message(error),
                "Gagal Menghubungkan #{platform_name(provider)}",
                target_origin
              )
          end
      end
    else
      {:error, conn} -> conn
    end
  end

  def disconnect(conn, %{"provider" => provider}) do
    with {:ok, provider} <- validate_provider(conn, provider),
         {:ok, user_id, conn} <- require_auth_user_id(conn) do
      Kv.set("#{provider}_connector_#{user_id}", nil)
      remove_community_connector(user_id, provider)
      json(conn, %{success: true, provider: provider})
    else
      {:error, conn} -> conn
    end
  end

  defp resolve_authorize_identity(conn, provider, init_ticket, client_origin) do
    if init_ticket != "" do
      init_key = "creator_oauth_init_#{init_ticket}"
      ticket_data = Kv.get(init_key, nil)
      Kv.set(init_key, nil)

      expires_at = is_map(ticket_data) && ticket_data["expiresAt"]
      now = System.system_time(:millisecond)

      if not is_map(ticket_data) or ticket_data["userId"] in [nil, ""] or
           ticket_data["provider"] != provider or not is_number(expires_at) or now > expires_at do
        {:error,
         conn
         |> put_resp_content_type("text/html")
         |> send_resp(
           401,
           "<html><body><p>Sesi OAuth #{platform_name(provider)} tidak valid atau telah kedaluwarsa.</p></body></html>"
         )}
      else
        {:ok, to_string(ticket_data["userId"]),
         resolve_allowed_client_origin(ticket_data["clientOrigin"])}
      end
    else
      auth_user_id = principal_user_id(conn.assigns[:principal])

      if auth_user_id == "" or auth_user_id == "default-user" do
        {:error,
         conn
         |> put_resp_content_type("text/html")
         |> send_resp(
           401,
           "<html><body><p>Autentikasi diperlukan untuk menghubungkan #{platform_name(provider)}.</p></body></html>"
         )}
      else
        {:ok, auth_user_id, client_origin}
      end
    end
  end

  defp validate_provider(conn, provider) do
    if provider in ["twitch", "youtube", "gmail", "drive", "calendar", "notion"] do
      {:ok, provider}
    else
      {:error,
       conn
       |> put_status(404)
       |> json(%{error: "PROVIDER_NOT_SUPPORTED", message: "Provider konektor tidak didukung."})}
    end
  end

  defp oauth_client("twitch"), do: TwitchClient
  defp oauth_client("youtube"), do: YouTubeClient
  defp oauth_client("gmail"), do: GmailClient
  defp oauth_client("drive"), do: DriveClient
  defp oauth_client("calendar"), do: CalendarClient
  defp oauth_client("notion"), do: NotionClient

  defp platform_name("twitch"), do: "Twitch"
  defp platform_name("youtube"), do: "YouTube"
  defp platform_name("gmail"), do: "Gmail"
  defp platform_name("drive"), do: "Google Drive"
  defp platform_name("calendar"), do: "Google Calendar"
  defp platform_name("notion"), do: "Notion"

  defp configured?("twitch") do
    Env.twitch_client_id() != "" and Env.twitch_client_secret() != ""
  end

  defp configured?("youtube") do
    Env.youtube_client_id() != "" and Env.youtube_client_secret() != ""
  end

  defp configured?("notion") do
    Env.notion_client_id() != "" and Env.notion_client_secret() != ""
  end

  defp configured?(_google_provider) do
    Env.google_oauth_client_id() != "" and Env.google_oauth_client_secret() != ""
  end

  defp get_connector(provider, user_id) do
    case Kv.get("#{provider}_connector_#{user_id}", nil) do
      connector when is_map(connector) -> connector
      _ -> %{}
    end
  end

  defp resolve_allowed_client_origin(raw_origin) do
    candidate = raw_origin |> to_string() |> String.trim() |> String.replace(~r/\/+$/, "")

    origin = if candidate != "" and Env.is_allowed_origin(candidate), do: origin_of(candidate)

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

  defp resolve_creator_callback_url(conn, provider, explicit_origin) do
    explicit = System.get_env("#{String.upcase(provider)}_CALLBACK_URL") || ""

    if String.trim(explicit) != "" do
      explicit
    else
      origin_param =
        (explicit_origin || List.first(get_req_header(conn, "origin")) || "")
        |> to_string()
        |> String.trim()
        |> String.replace(~r/\/+$/, "")

      cond do
        origin_param != "" and Env.is_allowed_origin(origin_param) ->
          case origin_of(origin_param) do
            nil -> forwarded_callback_or_default(conn, provider)
            origin -> "#{origin}/api/v1/connectors/creator/#{provider}/callback"
          end

        true ->
          forwarded_callback_or_default(conn, provider)
      end
    end
  end

  defp forwarded_callback_or_default(conn, provider) do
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
        "#{candidate_origin}/api/v1/connectors/creator/#{provider}/callback"
      else
        default_callback_url(provider)
      end
    else
      default_callback_url(provider)
    end
  end

  defp default_callback_url("twitch"), do: Env.twitch_callback_url()
  defp default_callback_url("youtube"), do: Env.youtube_callback_url()

  defp default_callback_url(provider),
    do: "#{Env.frontend_url()}/api/v1/connectors/creator/#{provider}/callback"

  defp upsert_community_connector(user_id, provider, connector) do
    if user_id not in ["", "default-user"] do
      key = "community_connectors_#{user_id}"
      list = Kv.get(key, [])
      list = if is_list(list), do: list, else: []

      entry = %{
        "id" => "conn_#{provider}_#{user_id}",
        "platformId" => provider,
        "platformName" => platform_name(provider),
        "icon" => provider,
        "accountName" => connector["accountName"],
        "displayName" => connector["displayName"] || connector["accountName"],
        "profileUrl" => connector["profileUrl"],
        "avatarUrl" => connector["avatarUrl"],
        "bio" => connector["bio"],
        "displayOnProfile" => true,
        "displayStatus" => true,
        "verified" => true,
        "oauthConnected" => true,
        "connectedAt" => connector["connectedAt"] || DateTime.utc_now() |> DateTime.to_iso8601()
      }

      filtered = Enum.reject(list, fn c -> is_map(c) and c["platformId"] == provider end)
      Kv.set(key, [entry | filtered])
    end
  end

  defp remove_community_connector(user_id, provider) do
    if user_id not in ["", "default-user"] do
      key = "community_connectors_#{user_id}"

      case Kv.get(key, []) do
        list when is_list(list) ->
          Kv.set(key, Enum.reject(list, fn c -> is_map(c) and c["platformId"] == provider end))

        _ ->
          :ok
      end
    end
  end

  defp render_connected(conn, provider, connector, target_origin) do
    label = platform_name(provider)
    account = connector["displayName"] || connector["accountName"] || label

    payload =
      safe_json_for_inline_script(%{
        "type" => "ANTICEIL_CREATOR_CONNECTED",
        "provider" => provider,
        "login" => connector["accountName"] || "",
        "name" => account,
        "avatarUrl" => connector["avatarUrl"] || nil,
        "profileUrl" => connector["profileUrl"] || nil
      })

    html(
      conn,
      200,
      """
      <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center"><h3>#{label} Terhubung (#{escape_html_text(to_string(account))})</h3><p style="color:#a1a1aa;font-size:13px">Jendela ini akan tertutup otomatis...</p><script>try{const payload=#{payload};try{new BroadcastChannel('#{@broadcast_channel}').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,#{safe_json_for_inline_script(target_origin)});}catch(e){}}catch(e){}setTimeout(()=>window.close(),350);</script></body></html>
      """
    )
  end

  defp render_error(conn, status, provider, error_code, message, target_origin) do
    label = platform_name(provider)

    payload =
      safe_json_for_inline_script(%{
        "type" => "ANTICEIL_CREATOR_ERROR",
        "provider" => provider,
        "error" => error_code
      })

    html(
      conn,
      status,
      """
      <html><body style="font-family:sans-serif;background:#09090b;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><div style="text-align:center;max-width:420px"><h3>Gagal Menghubungkan #{label}</h3><p style="color:#f87171;font-size:13px">#{escape_html_text(to_string(message))}</p><script>try{const payload=#{payload};try{new BroadcastChannel('#{@broadcast_channel}').postMessage(payload);}catch(e){}try{window.opener&&window.opener.postMessage(payload,#{safe_json_for_inline_script(target_origin)});}catch(e){}}catch(e){}</script></div></body></html>
      """
    )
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
