defmodule Anticeil.Features.Connectors.Data.Repositories.ConnectorsRepository do
  @behaviour Anticeil.Features.Connectors.Domain.Repositories.ConnectorsRepository

  alias Anticeil.Features.Connectors.Data.Clients.GithubClient

  @impl true
  def exchange_code(code, redirect_uri),
    do: wrap(fn -> GithubClient.exchange_oauth_code(code, redirect_uri) end)

  @impl true
  def run_mcp_action(access_token, params),
    do: wrap(fn -> GithubClient.run_mcp_action(access_token, params) end)

  defp wrap(fun) do
    try do
      {:ok, fun.()}
    rescue
      error -> {:error, error}
    end
  end
end
