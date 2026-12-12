defmodule Anticeil.Features.Connectors.Domain.UseCases.ExchangeGithubCode do
  alias Anticeil.Features.Connectors.Domain.Entities.GitHubConnector

  @spec execute(String.t(), String.t() | nil) :: {:ok, GitHubConnector.t()} | {:error, term()}
  def execute(code, redirect_uri \\ nil) when is_binary(code) do
    with {:ok, profile} <- repo().exchange_code(code, redirect_uri) do
      {:ok, GitHubConnector.from_map(profile)}
    end
  end

  defp repo, do: Application.fetch_env!(:anticeil_chat_api, :connectors_repository)
end
