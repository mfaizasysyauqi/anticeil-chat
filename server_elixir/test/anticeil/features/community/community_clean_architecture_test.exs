defmodule Anticeil.Features.Community.CommunityCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Data.Repositories.CommunityRepository
  alias Anticeil.Features.Community.Domain.Entities.Colony

  alias Anticeil.Features.Community.Domain.UseCases.{
    GetColony,
    GetColonyMembers,
    ListUserColonies,
    SetMemberRole
  }

  setup do
    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      name VARCHAR,
      owner_id VARCHAR(128)
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128)|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()|
    )

    :ok
  end

  test "colony entity maps round trip and detects boosts" do
    entity =
      Colony.new(%{
        "id" => "hub_1",
        "name" => "Anticeil",
        "boostsCount" => "2",
        "boostTier" => 1,
        "isPublic" => false
      })

    assert entity.id == "hub_1"
    assert entity.boosts_count == 2
    assert entity.is_public == false
    assert Colony.boosted?(entity) == true

    map = Colony.to_map(entity)
    assert map["boostsCount"] == 2
    assert map["isPublic"] == false
  end

  test "get colony usecase returns an entity or not_found" do
    user = sign_up("community-ca@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET name = $2, owner_id = $3|,
      [
        "hub_ca",
        "CA Hub",
        user["id"]
      ]
    )

    assert {:ok, colony} = GetColony.execute("hub_ca")
    assert colony.name == "CA Hub"

    assert {:error, :not_found} = GetColony.execute("hub_tidak_ada")

    assert {:ok, colonies} = ListUserColonies.execute(user["id"])
    assert Enum.any?(colonies, &(&1.id == "hub_ca"))

    assert {:ok, members} = GetColonyMembers.execute("hub_ca")
    assert is_list(members)

    assert :ok = SetMemberRole.execute("hub_ca", user["id"], "admin")
    assert {:error, :invalid_role} = SetMemberRole.execute("hub_ca", user["id"], "god")
  end

  test "community data repository implements the behaviour" do
    user = sign_up("community-ca-repo@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, owner_id) VALUES ($1, $2, $3) ON CONFLICT (id) DO UPDATE SET name = $2, owner_id = $3|,
      [
        "hub_ca_repo",
        "Repo Hub",
        user["id"]
      ]
    )

    record = CommunityRepository.get_colony("hub_ca_repo")
    assert record["name"] == "Repo Hub"

    assert is_list(CommunityRepository.list_colonies(user["id"]))
    assert is_list(CommunityRepository.list_members("hub_ca_repo"))
  end
end
