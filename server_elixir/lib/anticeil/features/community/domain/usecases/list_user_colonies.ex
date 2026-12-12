defmodule Anticeil.Features.Community.Domain.UseCases.ListUserColonies do
  alias Anticeil.Features.Community.Domain.Entities.Colony

  @spec execute(String.t()) :: {:ok, [Colony.t()]} | {:error, term()}
  def execute(user_id) when is_binary(user_id) do
    with {:ok, records} <- call(fn -> repo().list_colonies(user_id) end) do
      {:ok, records |> List.wrap() |> Enum.map(&Colony.new/1)}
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
