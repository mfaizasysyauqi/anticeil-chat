defmodule Anticeil.Features.Users.Domain.Entities.UserAccount do
  @moduledoc """
  Entitas akun pengguna. Murni Elixir: struct, typespec dan konversi map tanpa
  ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          id: String.t() | nil,
          email: String.t() | nil,
          name: String.t() | nil,
          username: String.t() | nil,
          avatar_url: String.t() | nil,
          status: String.t() | nil,
          platform_role: String.t() | nil,
          platform_id: String.t() | nil
        }

  defstruct [:id, :email, :name, :username, :avatar_url, :status, :platform_role, :platform_id]

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      id: fetch(map, :id),
      email: fetch(map, :email),
      name: fetch(map, :name),
      username: fetch(map, :username),
      avatar_url: fetch(map, :avatarUrl) || fetch(map, :avatar_url),
      status: fetch(map, :status),
      platform_role: fetch(map, :platformRole),
      platform_id: fetch(map, :platformId)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = account) do
    %{
      "id" => account.id,
      "email" => account.email,
      "name" => account.name,
      "username" => account.username,
      "avatarUrl" => account.avatar_url,
      "status" => account.status,
      "platformRole" => account.platform_role,
      "platformId" => account.platform_id
    }
  end

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end
end
