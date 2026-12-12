defmodule Anticeil.Features.Community.Domain.UseCases.GetColonyMembers do
  @spec execute(String.t()) :: {:ok, [map()]} | {:error, term()}
  def execute(colony_id) when is_binary(colony_id) do
    with {:ok, members} <- call(fn -> repo().list_members(colony_id) end) do
      {:ok, List.wrap(members)}
    end
  end

  defp call(fun) do
    {:ok, fun.()}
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
