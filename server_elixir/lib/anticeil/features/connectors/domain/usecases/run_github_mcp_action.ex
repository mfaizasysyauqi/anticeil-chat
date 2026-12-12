defmodule Anticeil.Features.Connectors.Domain.UseCases.RunGithubMcpAction do
  @spec execute(String.t(), map()) :: {:ok, term()} | {:error, term()}
  def execute(access_token, params) when is_binary(access_token) and is_map(params) do
    with {:ok, data} <- repo().run_mcp_action(access_token, params) do
      {:ok, data}
    end
  end

  defp repo, do: Application.fetch_env!(:anticeil_chat_api, :connectors_repository)
end
