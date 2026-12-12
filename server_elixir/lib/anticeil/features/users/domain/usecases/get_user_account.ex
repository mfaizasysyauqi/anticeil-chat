defmodule Anticeil.Features.Users.Domain.UseCases.GetUserAccount do
  alias Anticeil.Features.Users.Domain.Entities.UserAccount

  @spec execute(String.t()) :: {:ok, UserAccount.t()} | {:error, :not_found | term()}
  def execute(user_id) when is_binary(user_id) do
    with {:ok, profile} <- fetch_profile(user_id) do
      {:ok, UserAccount.new(profile)}
    end
  end

  defp fetch_profile(user_id) do
    case repo().get_profile(user_id) do
      nil -> {:error, :not_found}
      profile -> {:ok, profile}
    end
  rescue
    error -> {:error, error}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :users_repository,
      Anticeil.Features.Users.Data.Repositories.UsersRepository
    )
  end
end
