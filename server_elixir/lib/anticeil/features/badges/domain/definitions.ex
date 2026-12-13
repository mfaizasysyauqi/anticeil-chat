defmodule Anticeil.Features.Badges.Definitions do
  alias Anticeil.Features.Badges.Definitions.{Account, Community, Playtime}

  def badges, do: Playtime.badges() ++ Account.badges() ++ Community.badges()

  def valid_badge_ids do
    badges() |> Enum.map(& &1.id) |> MapSet.new()
  end
end
