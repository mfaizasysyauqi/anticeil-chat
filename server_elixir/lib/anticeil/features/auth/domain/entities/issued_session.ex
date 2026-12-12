defmodule Anticeil.Features.Auth.Domain.Entities.IssuedSession do
  @moduledoc """
  Hasil sesi login yang diterbitkan ke klien. Murni Elixir: struct, typespec
  dan konversi map tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          id: String.t() | nil,
          email: String.t() | nil,
          firstName: String.t() | nil,
          lastName: String.t() | nil,
          username: String.t() | nil,
          imageUrl: String.t() | nil,
          platformId: String.t() | nil,
          platformRole: String.t() | nil,
          status: String.t() | nil,
          projectId: String.t() | nil,
          token: String.t() | nil
        }

  defstruct [
    :id,
    :email,
    :firstName,
    :lastName,
    :username,
    :imageUrl,
    :platformId,
    :platformRole,
    :status,
    :projectId,
    :token
  ]

  @spec from_map(map() | nil) :: t()
  def from_map(nil), do: %__MODULE__{}

  def from_map(map) when is_map(map) do
    %__MODULE__{
      id: fetch(map, :id),
      email: fetch(map, :email),
      firstName: fetch(map, :firstName),
      lastName: fetch(map, :lastName),
      username: fetch(map, :username),
      imageUrl: fetch(map, :imageUrl),
      platformId: fetch(map, :platformId),
      platformRole: fetch(map, :platformRole),
      status: fetch(map, :status),
      projectId: fetch(map, :projectId),
      token: fetch(map, :token)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = session) do
    %{
      "id" => session.id,
      "email" => session.email,
      "firstName" => session.firstName,
      "lastName" => session.lastName,
      "username" => session.username,
      "imageUrl" => session.imageUrl,
      "platformId" => session.platformId,
      "platformRole" => session.platformRole,
      "status" => session.status,
      "projectId" => session.projectId,
      "token" => session.token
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
