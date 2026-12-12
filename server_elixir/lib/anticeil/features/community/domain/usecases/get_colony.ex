defmodule Anticeil.Features.Community.Domain.UseCases.GetColony do
  alias Anticeil.Features.Community.Domain.Entities.Colony

  @spec execute(String.t()) :: {:ok, Colony.t()} | {:error, :not_found | term()}
  def execute(colony_id) when is_binary(colony_id) do
    with {:ok, record} <- fetch(colony_id) do
      {:ok, Colony.new(record)}
    end
  end

  defp fetch(colony_id) do
    case repo().get_colony(colony_id) do
      nil -> {:error, :not_found}
      record -> {:ok, record}
    end
  rescue
    error -> {:error, error}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :community_repository,
      Anticeil.Features.Community.Data.Repositories.CommunityRepository
    )
  end
end
