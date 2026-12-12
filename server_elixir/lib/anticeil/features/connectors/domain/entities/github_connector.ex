defmodule Anticeil.Features.Connectors.Domain.Entities.GitHubConnector do
  @moduledoc """
  Profil konektor GitHub yang tersimpan di engine. Murni Elixir tanpa
  ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          access_token: String.t() | nil,
          login: String.t() | nil,
          name: String.t() | nil,
          avatar_url: String.t() | nil,
          html_url: String.t() | nil,
          bio: String.t() | nil,
          public_repos: integer() | nil
        }

  defstruct [:access_token, :login, :name, :avatar_url, :html_url, :bio, :public_repos]

  @spec from_map(map()) :: t()
  def from_map(map) when is_map(map) do
    %__MODULE__{
      access_token: field(map, :accessToken),
      login: field(map, :login),
      name: field(map, :name),
      avatar_url: field(map, :avatarUrl),
      html_url: field(map, :htmlUrl),
      bio: field(map, :bio),
      public_repos: field(map, :publicRepos)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = connector) do
    %{
      "accessToken" => connector.access_token,
      "login" => connector.login,
      "name" => connector.name,
      "avatarUrl" => connector.avatar_url,
      "htmlUrl" => connector.html_url,
      "bio" => connector.bio,
      "publicRepos" => connector.public_repos
    }
  end

  defp field(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end
end
