defmodule Anticeil.Core.Plugs.ApiKeyScope do
  import Plug.Conn

  @safe_methods ["GET", "HEAD", "OPTIONS"]
  @exempt_prefixes ["/mcp", "/api/mcp"]

  def init(opts), do: opts

  def call(conn, _opts) do
    principal = conn.assigns[:principal]

    scopes =
      if is_map(principal) and conn.assigns[:auth_source] == :header do
        principal["apiKeyScopes"]
      end

    cond do
      not is_list(scopes) -> conn
      "*" in scopes -> conn
      conn.method in @safe_methods -> conn
      exempt?(conn.request_path) -> conn
      Enum.any?(scopes, &String.ends_with?(&1, ":write")) -> conn
      true -> deny(conn)
    end
  end

  defp exempt?(path) do
    Enum.any?(@exempt_prefixes, fn prefix ->
      path == prefix or String.starts_with?(path, prefix <> "/")
    end)
  end

  defp deny(conn) do
    conn
    |> put_status(403)
    |> Phoenix.Controller.json(%{
      "success" => false,
      "message" => "API key ini tidak punya akses tulis."
    })
    |> halt()
  end
end
