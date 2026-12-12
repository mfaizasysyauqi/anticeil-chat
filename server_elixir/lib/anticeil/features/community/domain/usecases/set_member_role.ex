defmodule Anticeil.Features.Community.Domain.UseCases.SetMemberRole do
  @allowed_roles ["owner", "admin", "moderator", "member", "bot"]

  @spec execute(String.t(), String.t(), String.t()) :: :ok | {:error, term()}
  def execute(colony_id, user_id, role)
      when is_binary(colony_id) and is_binary(user_id) do
    with :ok <- validate(role),
         :ok <- repo().set_member_role(colony_id, user_id, role) do
      :ok
    end
  end

  defp validate(role) do
    if role in @allowed_roles, do: :ok, else: {:error, :invalid_role}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :community_repository,
      Anticeil.Features.Community.Data.Repositories.CommunityRepository
    )
  end
end
