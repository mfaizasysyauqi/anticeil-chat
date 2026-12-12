defmodule Anticeil.Features.Community.Data.Repositories.CommunityRepository do
  @behaviour Anticeil.Features.Community.Domain.Repositories.CommunityRepository

  alias Anticeil.Features.Community.Engine.{ColonyMembers, Hubs}

  @impl true
  def get_colony(colony_id), do: Hubs.load_hub_record_by_id(colony_id)

  @impl true
  def list_colonies(user_id), do: Hubs.get_hubs(user_id, nil)

  @impl true
  def list_members(colony_id) do
    {:ok, members} = ColonyMembers.get_members(colony_id)
    members
  rescue
    _ -> []
  end

  @impl true
  def set_member_role(colony_id, user_id, role) do
    Anticeil.Core.Db.query(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, $4) ON CONFLICT (hub_id, user_id) DO UPDATE SET role = $4",
      ["mem_#{colony_id}_#{user_id}", colony_id, user_id, role]
    )

    :ok
  end
end
