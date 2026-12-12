defmodule AnticeilChatApiWeb.EngineDispatchController do
  use AnticeilChatApiWeb, :controller

  alias AnticeilChatApi.Features.Community.Engine.RouteRegistry
  alias AnticeilChatApi.Core.Json

  def dispatch(conn, _params) do
    segments = conn.path_info

    relative =
      case segments do
        ["api", "v1" | rest] -> rest
        ["v1" | rest] -> rest
        _ -> segments
      end

    case RouteRegistry.match(conn.method, relative) do
      nil ->
        conn
        |> put_status(404)
        |> json(%{error: "NOT_FOUND", message: "Rute engine tidak ditemukan."})

      {handler_name, path_params} ->
        case RouteRegistry.handlers()[handler_name] do
          nil ->
            conn
            |> put_status(501)
            |> json(%{
              error: "HANDLER_NOT_PORTED",
              message: "Handler engine #{handler_name} belum diport ke Elixir."
            })

          handler ->
            ctx = build_ctx(conn, path_params)
            render_result(conn, handler.(ctx))
        end
    end
  end

  defp build_ctx(conn, path_params) do
    body_params = if is_map(conn.body_params), do: conn.body_params, else: %{}
    query_params = conn.query_params || %{}
    principal = conn.assigns[:principal]

    user_id =
      if is_map(principal), do: to_string(principal["id"] || principal["sub"] || ""), else: ""

    headers =
      Enum.reduce(conn.req_headers, %{}, fn {key, value}, acc -> Map.put(acc, key, value) end)

    %{
      user_id: user_id,
      principal: principal,
      params: path_params |> Map.merge(query_params) |> Map.merge(body_params),
      path_params: path_params,
      query: query_params,
      body: body_params,
      headers: headers,
      conn: conn
    }
  end

  defp render_result(conn, result) do
    case result do
      {:ok, %Plug.Conn{} = conn_result} ->
        conn_result

      {:ok, status, data} when is_integer(status) ->
        conn |> put_status(status) |> json(Json.normalize(data))

      {:ok, data} ->
        json(conn, Json.normalize(data))

      {:queued, data} ->
        conn |> put_status(202) |> json(Json.normalize(data))

      {:html, html} ->
        conn |> put_resp_content_type("text/html") |> send_resp(200, html)

      {:error, status, data} ->
        conn |> put_status(status) |> json(Json.normalize(data))

      %Plug.Conn{} = conn_result ->
        conn_result

      nil ->
        json(conn, nil)

      data ->
        json(conn, Json.normalize(data))
    end
  end
end
