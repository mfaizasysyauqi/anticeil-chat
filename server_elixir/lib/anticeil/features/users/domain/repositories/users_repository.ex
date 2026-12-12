defmodule Anticeil.Features.Users.Domain.Repositories.UsersRepository do
  @moduledoc "Kontrak akses data akun pengguna."

  @callback get_profile(user_id :: String.t()) :: map() | nil

  @callback get_personal_project_id(platform_id :: String.t() | nil) :: String.t() | nil

  @callback list_users(platform_id :: String.t() | nil, limit :: pos_integer()) :: [map()]

  @callback update_profile(user_id :: String.t(), fields :: map()) :: map() | nil
end
