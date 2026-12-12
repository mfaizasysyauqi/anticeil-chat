defmodule Anticeil.Features.Badges.Domain.Entities.BadgeStats do
  @moduledoc """
  Statistik badge tersimpan per user. Murni Elixir: defstruct, typespec dan
  konversi map tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          user_id: String.t() | nil,
          playtime_seconds: non_neg_integer(),
          stream_seconds: non_neg_integer(),
          games_played: [String.t()],
          hidden_badges: [String.t()],
          badge_order: [String.t()],
          seen_badges: [String.t()],
          unlocked_at_map: map()
        }

  defstruct user_id: nil,
            playtime_seconds: 0,
            stream_seconds: 0,
            games_played: [],
            hidden_badges: [],
            badge_order: [],
            seen_badges: [],
            unlocked_at_map: %{}

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      user_id: fetch(map, :userId),
      playtime_seconds: to_int(fetch(map, :playtimeSeconds)),
      stream_seconds: to_int(fetch(map, :streamSeconds)),
      games_played: to_list(fetch(map, :gamesPlayed)),
      hidden_badges: to_list(fetch(map, :hiddenBadges)),
      badge_order: to_list(fetch(map, :badgeOrder)),
      seen_badges: to_list(fetch(map, :seenBadges)),
      unlocked_at_map: as_map(fetch(map, :unlockedAtMap))
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = stats) do
    %{
      "userId" => stats.user_id,
      "playtimeSeconds" => stats.playtime_seconds,
      "streamSeconds" => stats.stream_seconds,
      "gamesPlayed" => stats.games_played,
      "hiddenBadges" => stats.hidden_badges,
      "badgeOrder" => stats.badge_order,
      "seenBadges" => stats.seen_badges,
      "unlockedAtMap" => stats.unlocked_at_map
    }
  end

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

  defp to_list(value) when is_list(value), do: value
  defp to_list(_), do: []

  defp as_map(value) when is_map(value), do: value
  defp as_map(_), do: %{}
end
