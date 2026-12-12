defmodule Anticeil.Features.Community.Domain.Entities.Colony do
  @moduledoc """
  Entitas colony (hub) Anticeil. Murni Elixir: struct, typespec dan konversi map
  tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          id: String.t() | nil,
          name: String.t() | nil,
          description: String.t(),
          owner_id: String.t() | nil,
          invite_code: String.t() | nil,
          custom_invite_vanity: String.t() | nil,
          is_public: boolean(),
          visibility: String.t(),
          boosts_count: non_neg_integer(),
          boost_tier: non_neg_integer(),
          tier: String.t(),
          members_count: non_neg_integer(),
          role: String.t() | nil
        }

  defstruct [
    :id,
    :name,
    :owner_id,
    :invite_code,
    :custom_invite_vanity,
    :role,
    description: "",
    is_public: true,
    visibility: "public",
    boosts_count: 0,
    boost_tier: 0,
    tier: "free",
    members_count: 0
  ]

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      id: fetch(map, :id),
      name: fetch(map, :name),
      description: fetch(map, :description) || "",
      owner_id: fetch(map, :ownerId) || fetch(map, :owner_id),
      invite_code: fetch(map, :inviteCode) || fetch(map, :invite_code),
      custom_invite_vanity: fetch(map, :customInviteVanity) || fetch(map, :custom_invite_vanity),
      is_public:
        cond do
          Map.has_key?(map, "isPublic") -> map["isPublic"] != false
          Map.has_key?(map, :isPublic) -> map[:isPublic] != false
          Map.has_key?(map, "is_public") -> map["is_public"] != false
          true -> true
        end,
      visibility: to_string(fetch(map, :visibility) || "public"),
      boosts_count: to_int(fetch(map, :boostsCount) || fetch(map, :boosts_count)),
      boost_tier: to_int(fetch(map, :boostTier) || fetch(map, :boost_tier)),
      tier: to_string(fetch(map, :tier) || "free"),
      members_count: to_int(fetch(map, :membersCount) || fetch(map, :members_count)),
      role: fetch(map, :role)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = colony) do
    %{
      "id" => colony.id,
      "name" => colony.name,
      "description" => colony.description,
      "ownerId" => colony.owner_id,
      "inviteCode" => colony.invite_code,
      "customInviteVanity" => colony.custom_invite_vanity,
      "isPublic" => colony.is_public,
      "visibility" => colony.visibility,
      "boostsCount" => colony.boosts_count,
      "boostTier" => colony.boost_tier,
      "tier" => colony.tier,
      "membersCount" => colony.members_count,
      "role" => colony.role
    }
  end

  @spec boosted?(t()) :: boolean()
  def boosted?(%__MODULE__{boost_tier: tier}), do: tier >= 1

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
