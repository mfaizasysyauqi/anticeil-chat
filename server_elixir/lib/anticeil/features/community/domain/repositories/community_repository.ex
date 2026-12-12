defmodule Anticeil.Features.Community.Domain.Repositories.CommunityRepository do
  @moduledoc "Kontrak akses data untuk fitur community (colony & member)."

  @callback get_colony(colony_id :: String.t()) :: map() | nil

  @callback list_colonies(user_id :: String.t()) :: [map()]

  @callback list_members(colony_id :: String.t()) :: [map()]

  @callback set_member_role(colony_id :: String.t(), user_id :: String.t(), role :: String.t()) ::
              :ok
end
