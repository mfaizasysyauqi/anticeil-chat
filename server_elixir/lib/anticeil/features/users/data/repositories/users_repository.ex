defmodule Anticeil.Features.Users.Data.Repositories.UsersRepository do
  @behaviour Anticeil.Features.Users.Domain.Repositories.UsersRepository

  alias Anticeil.Core.Users
  alias Anticeil.Features.Users.Profile
  alias Anticeil.Features.Users.ProfileStore

  @impl true
  def get_profile(user_id), do: Users.get_db_user_profile(user_id)

  @impl true
  def get_personal_project_id(platform_id), do: Users.get_personal_project_id(platform_id)

  @impl true
  def list_users(platform_id, limit), do: Profile.Data.fetch_users_list(platform_id, limit)

  @impl true
  def update_profile(user_id, fields) do
    ProfileStore.persist_full(user_id, fields)
  rescue
    _ -> nil
  end
end
