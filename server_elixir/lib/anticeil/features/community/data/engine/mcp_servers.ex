defmodule Anticeil.Features.Community.Data.Engine.McpServers do
  alias Anticeil.Config.Env
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Connectors.Data.Clients.{McpClient, McpOAuth}

  @blocked_headers [
    "host",
    "content-length",
    "transfer-encoding",
    "connection",
    "accept",
    "content-type"
  ]

  @key_prefix "custom_mcp_connector_servers_"
  @legacy_key_prefix "custom_mcp_servers_"
  @oauth_state_prefix "mcp_oauth_state_"
  @oauth_state_ttl_ms 10 * 60_000
  @token_skew_ms 60_000

  def list(user_id) do
    user_id |> load_raw() |> Enum.map(&public_view/1)
  end

  def create(user_id, body) do
    name = trimmed(body["name"])
    url = trimmed(body["url"] || body["serverUrl"])
    auth_type = normalize_auth_type(body["authType"] || body["auth_type"])
    headers = normalize_headers(body["headers"])

    cond do
      name == nil ->
        {:error, "Nama server MCP wajib diisi."}

      url == nil ->
        {:error, "URL server MCP wajib diisi."}

      auth_type == "oauth" ->
        create_oauth(user_id, name, url, body)

      Enum.any?(headers, &invalid_header?/1) ->
        {:error, "Header tidak valid atau tidak diizinkan."}

      true ->
        create_with_headers(user_id, name, url, headers)
    end
  end

  def test(user_id, id) do
    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        with {:ok, server} <- ensure_token(user_id, server) do
          case McpClient.list_tools(server["url"], auth_headers(server)) do
            {:ok, info} ->
              updated =
                Map.merge(server, %{
                  "tools" => info["tools"],
                  "protocolVersion" => info["protocolVersion"],
                  "status" => connected_status(server),
                  "lastCheckedAt" => Time.now_iso(),
                  "lastError" => nil
                })

              replace(user_id, updated)
              {:ok, public_view(updated)}

            {:error, {:unauthorized, _headers}} ->
              mark_needs_reauth(user_id, server)
              {:error, "Otorisasi kedaluwarsa. Hubungkan ulang server MCP."}

            {:error, message} ->
              updated =
                Map.merge(server, %{
                  "lastError" => error_message(message),
                  "lastCheckedAt" => Time.now_iso()
                })

              replace(user_id, updated)
              {:error, error_message(message)}
          end
        end
    end
  end

  def delete(user_id, id) do
    persist(user_id, Enum.reject(load_raw(user_id), &(&1["id"] == id)))
    :ok
  end

  def call_tool(user_id, id, tool_name, arguments) do
    arguments = if is_map(arguments), do: arguments, else: %{}
    tool_name = to_string(tool_name || "")

    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        with {:ok, server} <- ensure_token(user_id, server) do
          case McpClient.call_tool(server["url"], auth_headers(server), tool_name, arguments) do
            {:error, {:unauthorized, _headers}} ->
              case refresh_server(user_id, server) do
                {:ok, refreshed} ->
                  McpClient.call_tool(
                    refreshed["url"],
                    auth_headers(refreshed),
                    tool_name,
                    arguments
                  )

                error ->
                  error
              end

            other ->
              other
          end
        end
    end
  end

  def start_oauth(user_id, id) do
    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        with {:ok, discovery} <- McpOAuth.discover(server["url"]),
             redirect_uri = callback_url(),
             {:ok, client} <-
               McpOAuth.register_client(
                 discovery,
                 redirect_uri,
                 server["clientId"],
                 server["clientSecret"]
               ),
             pkce = McpOAuth.pkce(),
             state = random_token() do
          Kv.set(state_key(state), %{
            "userId" => user_id,
            "serverId" => id,
            "url" => server["url"],
            "redirectUri" => redirect_uri,
            "clientOrigin" => Env.frontend_url(),
            "clientId" => client["clientId"],
            "clientSecret" => client["clientSecret"],
            "tokenAuthMethod" => client["tokenAuthMethod"],
            "tokenEndpoint" => discovery["tokenEndpoint"],
            "resource" => discovery["resource"],
            "scope" => discovery["scope"],
            "codeVerifier" => pkce["verifier"],
            "expiresAt" => System.system_time(:millisecond) + @oauth_state_ttl_ms
          })

          updated =
            Map.merge(server, %{
              "status" => "pending",
              "lastError" => nil,
              "clientId" => client["clientId"],
              "clientSecret" => client["clientSecret"],
              "tokenAuthMethod" => client["tokenAuthMethod"],
              "tokenEndpoint" => discovery["tokenEndpoint"],
              "resource" => discovery["resource"],
              "scope" => discovery["scope"]
            })

          replace(user_id, updated)

          authorize_url =
            McpOAuth.authorization_url(discovery, %{
              "clientId" => client["clientId"],
              "redirectUri" => redirect_uri,
              "codeChallenge" => pkce["challenge"],
              "state" => state,
              "scope" => discovery["scope"],
              "resource" => discovery["resource"]
            })

          {:ok, authorize_url}
        else
          {:error, :no_auth_required} ->
            {:error, "Server ini tidak meminta OAuth. Gunakan mode header."}

          {:error, message} ->
            {:error, oauth_error(message)}
        end
    end
  end

  def complete_oauth(state, code) do
    key = state_key(state)
    state_data = Kv.get(key, nil)
    Kv.set(key, nil)

    origin =
      if is_map(state_data) and state_data["clientOrigin"] not in [nil, ""] do
        state_data["clientOrigin"]
      else
        Env.frontend_url()
      end

    cond do
      not is_map(state_data) ->
        {:error, "State OAuth tidak valid atau telah kedaluwarsa.", origin}

      is_number(state_data["expiresAt"]) and
          System.system_time(:millisecond) > state_data["expiresAt"] ->
        {:error, "State OAuth tidak valid atau telah kedaluwarsa.", origin}

      code in [nil, ""] ->
        {:error, "Kode OAuth tidak ada.", origin}

      true ->
        complete_exchange(
          to_string(state_data["userId"]),
          to_string(state_data["serverId"]),
          state_data,
          code,
          origin
        )
    end
  end

  def disconnect_oauth(user_id, id) do
    case find(user_id, id) do
      nil ->
        {:error, :not_found}

      server ->
        updated =
          server
          |> Map.drop(["accessToken", "refreshToken", "expiresAt", "scope"])
          |> Map.put("status", "pending")

        replace(user_id, updated)
        :ok
    end
  end

  def public_view(server) do
    headers = if is_list(server["headers"]), do: server["headers"], else: []

    server
    |> Map.drop([
      "headers",
      "clientSecret",
      "accessToken",
      "refreshToken",
      "tokenEndpoint",
      "tokenAuthMethod",
      "codeVerifier"
    ])
    |> Map.put("headerKeys", Enum.map(headers, & &1["key"]))
    |> Map.put("authType", server["authType"] || "headers")
    |> Map.put("status", server["status"] || "connected")
  end

  def callback_url, do: Env.mcp_oauth_callback_url()

  defp create_with_headers(user_id, name, url, headers) do
    case McpClient.list_tools(url, header_pairs(headers)) do
      {:ok, info} ->
        now = Time.now_iso()

        server = %{
          "id" => new_id(),
          "name" => name,
          "url" => url,
          "authType" => "headers",
          "headers" => headers,
          "tools" => info["tools"],
          "protocolVersion" => info["protocolVersion"],
          "lastCheckedAt" => now,
          "lastError" => nil,
          "createdAt" => now
        }

        persist(user_id, [server | load_raw(user_id)])
        {:ok, public_view(server), %{}}

      {:error, {:unauthorized, _headers}} ->
        {:error, "Server menolak koneksi. Tambahkan header otorisasi atau gunakan mode OAuth."}

      {:error, message} ->
        {:error, "Gagal terhubung ke server MCP: #{error_message(message)}"}
    end
  end

  defp create_oauth(user_id, name, url, body) do
    now = Time.now_iso()

    server = %{
      "id" => new_id(),
      "name" => name,
      "url" => url,
      "authType" => "oauth",
      "headers" => [],
      "clientId" => trimmed(body["clientId"]) || "",
      "clientSecret" => to_string(body["clientSecret"] || ""),
      "status" => "pending",
      "tools" => [],
      "protocolVersion" => nil,
      "lastCheckedAt" => nil,
      "lastError" => nil,
      "createdAt" => now
    }

    persist(user_id, [server | load_raw(user_id)])

    case start_oauth(user_id, server["id"]) do
      {:ok, authorize_url} ->
        {:ok, public_view(server), %{"authorizeUrl" => authorize_url}}

      {:error, message} ->
        delete(user_id, server["id"])
        {:error, message}
    end
  end

  defp complete_exchange(user_id, server_id, state_data, code, origin) do
    case find(user_id, server_id) do
      nil ->
        {:error, "Server MCP tidak ditemukan.", origin}

      server ->
        case McpOAuth.exchange_code(state_data, code) do
          {:ok, token} ->
            updated =
              server
              |> merge_token(token)
              |> Map.merge(%{"status" => "connected", "lastError" => nil})

            case refresh_tools(user_id, updated) do
              {:ok, final} ->
                {:ok, public_view(final), origin}

              {:error, message} ->
                failed =
                  Map.merge(updated, %{"status" => "needs_reauth", "lastError" => message})

                replace(user_id, failed)
                {:error, message, origin}
            end

          {:error, message} ->
            failed =
              Map.merge(server, %{
                "status" => "needs_reauth",
                "lastError" => oauth_error(message)
              })

            replace(user_id, failed)
            {:error, oauth_error(message), origin}
        end
    end
  end

  defp refresh_tools(user_id, server) do
    case McpClient.list_tools(server["url"], auth_headers(server)) do
      {:ok, info} ->
        updated =
          Map.merge(server, %{
            "tools" => info["tools"],
            "protocolVersion" => info["protocolVersion"],
            "lastCheckedAt" => Time.now_iso(),
            "lastError" => nil
          })

        replace(user_id, updated)
        {:ok, updated}

      {:error, {:unauthorized, _headers}} ->
        {:error, "Otorisasi ditolak server MCP. Hubungkan ulang."}

      {:error, message} ->
        {:error, error_message(message)}
    end
  end

  defp ensure_token(_user_id, %{"authType" => auth_type} = server) when auth_type != "oauth",
    do: {:ok, server}

  defp ensure_token(user_id, server) do
    if token_expired?(server) and server["refreshToken"] not in [nil, ""] do
      :global.trans({__MODULE__, server["id"]}, fn ->
        fresh = find(user_id, server["id"]) || server

        if token_expired?(fresh) do
          refresh_server(user_id, fresh)
        else
          {:ok, fresh}
        end
      end)
    else
      {:ok, server}
    end
  end

  defp refresh_server(user_id, server) do
    case McpOAuth.refresh(server) do
      {:ok, token} ->
        updated =
          server
          |> merge_token(token)
          |> Map.merge(%{"status" => "connected", "lastError" => nil})

        replace(user_id, updated)
        {:ok, updated}

      {:error, message} ->
        mark_needs_reauth(user_id, server, message)
        {:error, "Otorisasi kedaluwarsa. Hubungkan ulang server MCP."}
    end
  end

  defp mark_needs_reauth(user_id, server, message \\ nil) do
    updated =
      Map.merge(server, %{
        "status" => "needs_reauth",
        "lastError" => message || "Otorisasi kedaluwarsa."
      })

    replace(user_id, updated)
  end

  defp merge_token(server, token) do
    server
    |> Map.put("accessToken", token["accessToken"])
    |> Map.put("refreshToken", token["refreshToken"] || server["refreshToken"])
    |> Map.put("expiresAt", token["expiresAt"])
    |> Map.put("scope", token["scope"] || server["scope"])
  end

  defp token_expired?(server) do
    expires_at = server["expiresAt"]

    is_number(expires_at) and
      System.system_time(:millisecond) + @token_skew_ms >= expires_at
  end

  defp auth_headers(%{"authType" => "oauth"} = server) do
    case server["accessToken"] do
      token when is_binary(token) and token != "" -> [{"authorization", "Bearer #{token}"}]
      _ -> []
    end
  end

  defp auth_headers(server), do: header_pairs(server["headers"] || [])

  defp connected_status(%{"authType" => "oauth"}), do: "connected"
  defp connected_status(server), do: server["status"] || "connected"

  defp persist(user_id, servers), do: Kv.set(key(user_id), servers)

  defp load_raw(user_id) do
    raw =
      case Kv.get(key(user_id), nil) do
        nil -> Kv.get(legacy_key(user_id), [])
        value -> value
      end

    if is_list(raw), do: Enum.filter(raw, &is_map/1), else: []
  end

  defp find(user_id, id), do: Enum.find(load_raw(user_id), &(&1["id"] == id))

  defp replace(user_id, server) do
    persist(
      user_id,
      Enum.map(load_raw(user_id), fn item ->
        if item["id"] == server["id"], do: server, else: item
      end)
    )
  end

  defp key(user_id), do: "#{@key_prefix}#{user_id}"

  defp legacy_key(user_id), do: "#{@legacy_key_prefix}#{user_id}"

  defp state_key(state), do: "#{@oauth_state_prefix}#{state}"

  defp new_id, do: "mcp_#{:crypto.strong_rand_bytes(6) |> Base.encode16(case: :lower)}"

  defp random_token,
    do: :crypto.strong_rand_bytes(24) |> Base.url_encode64(padding: false)

  defp normalize_auth_type(value) do
    case value |> to_string() |> String.trim() |> String.downcase() do
      "oauth" -> "oauth"
      _ -> "headers"
    end
  end

  defp normalize_headers(raw) when is_list(raw) do
    raw
    |> Enum.filter(&is_map/1)
    |> Enum.map(fn item ->
      %{
        "key" => item["key"] |> to_string() |> String.trim(),
        "value" => item["value"] |> to_string() |> String.trim()
      }
    end)
    |> Enum.reject(&(&1["key"] == ""))
  end

  defp normalize_headers(_raw), do: []

  defp header_pairs(headers) do
    Enum.map(headers, fn header -> {header["key"], header["value"]} end)
  end

  defp invalid_header?(%{"key" => key, "value" => value}) do
    down = String.downcase(key)

    down in @blocked_headers or String.contains?(key, [":", " ", "\r", "\n", "\t"]) or
      String.contains?(value, ["\r", "\n"])
  end

  defp trimmed(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp oauth_error({:unauthorized, _headers}), do: "Server MCP menolak koneksi."
  defp oauth_error(message) when is_binary(message), do: message
  defp oauth_error(message), do: to_string(message)

  defp error_message(message) when is_binary(message), do: message
  defp error_message(message), do: to_string(message)
end
