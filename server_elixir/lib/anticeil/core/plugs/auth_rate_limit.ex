defmodule Anticeil.Core.Plugs.AuthRateLimit do
  @moduledoc "Membatasi laju permintaan ke endpoint autentikasi per alamat IP."

  import Plug.Conn

  @max_requests 20
  @window_ms 60_000
  @table :anticeil_auth_rate_limit
  @protected_suffixes [
    "/sign-in",
    "/sign-up",
    "/federated/claim",
    "/qr/ticket",
    "/qr/authorize",
    "/resend-verification",
    "/forgot-password",
    "/reset-password"
  ]

  def init(opts), do: opts

  def call(conn, _opts) do
    if protected?(conn) and rate_limit_max() > 0 do
      ensure_table()
      key = client_ip(conn)
      now = System.monotonic_time(:millisecond)

      case :ets.lookup(@table, key) do
        [{^key, count, window_start}] when now - window_start < @window_ms ->
          if count >= rate_limit_max() do
            conn
            |> put_resp_content_type("application/json")
            |> send_resp(
              429,
              Jason.encode!(%{
                message: "Terlalu banyak percobaan. Coba lagi dalam satu menit."
              })
            )
            |> halt()
          else
            :ets.insert(@table, {key, count + 1, window_start})
            conn
          end

        _ ->
          :ets.insert(@table, {key, 1, now})
          maybe_sweep(now)
          conn
      end
    else
      conn
    end
  end

  defp rate_limit_max do
    Application.get_env(:anticeil_chat_api, :auth_rate_limit_max, @max_requests)
  end

  defp protected?(conn) do
    conn.method == "POST" and
      (String.starts_with?(conn.request_path, "/v1/authn") or
         String.starts_with?(conn.request_path, "/api/v1/authn") or
         String.starts_with?(conn.request_path, "/v1/authentication") or
         String.starts_with?(conn.request_path, "/api/v1/authentication")) and
      Enum.any?(@protected_suffixes, &String.ends_with?(conn.request_path, &1))
  end

  defp ensure_table do
    case :ets.whereis(@table) do
      :undefined ->
        try do
          :ets.new(@table, [:named_table, :public, :set, write_concurrency: true])
        rescue
          ArgumentError -> :ok
        end

      _existing ->
        :ok
    end

    :ok
  end

  defp maybe_sweep(now) do
    if :ets.info(@table, :size) > 50_000 do
      :ets.select_delete(@table, [
        {{:"$1", :"$2", :"$3"}, [{:"=<", :"$3", now - 2 * @window_ms}], [true]}
      ])
    end

    :ok
  end

  defp client_ip(conn) do
    remote = conn.remote_ip |> :inet.ntoa() |> to_string()

    if private_ip?(conn.remote_ip) do
      case forwarded_ip(conn) do
        nil -> remote
        ip -> ip
      end
    else
      remote
    end
  end

  defp forwarded_ip(conn) do
    case get_req_header(conn, "x-forwarded-for") do
      [forwarded | _] ->
        forwarded
        |> String.split(",")
        |> List.last()
        |> to_string()
        |> String.trim()
        |> case do
          "" -> real_ip_header(conn)
          ip -> ip
        end

      _ ->
        real_ip_header(conn)
    end
  end

  defp real_ip_header(conn) do
    case get_req_header(conn, "x-real-ip") do
      [ip | _] -> String.trim(ip)
      _ -> nil
    end
  end

  defp private_ip?({127, _, _, _}), do: true
  defp private_ip?({10, _, _, _}), do: true
  defp private_ip?({172, b, _, _}) when b >= 16 and b <= 31, do: true
  defp private_ip?({192, 168, _, _}), do: true
  defp private_ip?({0, 0, 0, 0, 0, 0, 0, 1}), do: true
  defp private_ip?(_), do: false
end
