defmodule AnticeilChatApiWeb.CommunityEngineStateTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Community.Engine.State

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_hubs CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      invite_code VARCHAR,
      custom_invite_vanity VARCHAR,
      safety_settings JSONB,
      is_public BOOLEAN DEFAULT TRUE,
      boosts_count INT DEFAULT 0,
      boost_tier INT DEFAULT 0,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("DROP TABLE IF EXISTS anticeil_community_invites CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_invites (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      code VARCHAR,
      status VARCHAR DEFAULT 'active'
    )
    """)

    Repo.query!("TRUNCATE anticeil_community_hubs, anticeil_community_invites CASCADE")
    :ok
  end

  test "animated gif detection" do
    assert State.is_animated_gif_media("https://cdn.example/x.gif?size=large")
    assert State.is_animated_gif_media("data:image/png;base64,abc") == false
    assert State.is_animated_gif_media("https://cdn.example/x.apng")
    assert State.is_animated_gif_media("https://cdn.example/x.webp") == false
    assert State.is_animated_gif_media(nil) == false
  end

  test "presence is persisted and invisible is hidden from others" do
    user = sign_up("engine-presence@example.com")

    result = State.set_user_presence_status(user["id"], "invisible", "fokus")
    assert result.status == "invisible"
    assert result.publicStatus == "offline"

    assert State.resolve_public_presence_status(user["id"], user["id"]) == "invisible"
    assert State.resolve_public_presence_status(user["id"], "someone-else") == "offline"

    stored = Kv.get("user_presence_map_kv")
    assert stored[user["id"]]["status"] == "invisible"
    assert stored[user["id"]]["customText"] == "fokus"

    dnd = State.set_user_presence_status(user["id"], "dnd")
    assert dnd.publicStatus == "dnd"

    invalid = State.set_user_presence_status(user["id"], "not-a-status")
    assert invalid.status == "online"
  end

  test "invite codes avoid reserved and taken codes" do
    code = State.generate_unique_invite_code()
    assert String.length(code) == 8
    assert Regex.match?(~r/^[A-HJ-NP-Z2-9]+$/, code)

    assert State.is_invite_code_taken("anticeil") == true
    assert State.is_invite_code_taken("") == true

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, invite_code) VALUES ($1, $2, $3)|,
      ["hub_invite", "Invite Hub", "MYINVITE"]
    )

    assert State.is_invite_code_taken("myinvite") == true
    assert State.is_invite_code_taken("myinvite", "hub_invite") == false
    assert State.is_invite_code_taken("freshcode") == false
  end

  test "invite pause state respects expiry and safety settings" do
    hub_id = "hub_pause_#{System.unique_integer([:positive])}"

    assert State.get_colony_invite_pause_state(hub_id).paused == false

    Kv.set("colony_security_pause_#{hub_id}", %{
      "isPaused" => true,
      "pausedUntil" => DateTime.utc_now() |> DateTime.add(3600, :second) |> DateTime.to_iso8601()
    })

    assert State.get_colony_invite_pause_state(hub_id).paused == true

    Kv.set("colony_security_pause_#{hub_id}", %{
      "isPaused" => true,
      "pausedUntil" => DateTime.utc_now() |> DateTime.add(-3600, :second) |> DateTime.to_iso8601()
    })

    assert State.get_colony_invite_pause_state(hub_id).paused == false

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, name, safety_settings) VALUES ($1, $2, $3::jsonb)|,
      [hub_id, "Safety Hub", Jason.encode!(%{"raidProtection" => %{"autoPauseInvites" => true}})]
    )

    assert State.get_colony_invite_pause_state(hub_id).paused == true
  end

  test "hub boost sync recomputes count and tier from the booster ledger" do
    hub_id = "hub_boost_#{System.unique_integer([:positive])}"

    State.put(:memory_hubs, [%{"id" => hub_id, "boostsCount" => 0, "boostTier" => 0}])

    State.put(:memory_boosters, %{
      hub_id => [
        %{
          id: "bst_1",
          hubId: hub_id,
          userId: "u1",
          boostCount: 2,
          startedAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2030-01-01T00:00:00.000Z",
          status: "active",
          source: "manual",
          expiredAt: nil
        }
      ]
    })

    evaluated = State.sync_memory_hub_boosts(hub_id)
    assert evaluated.activeBoostsCount == 2
    assert evaluated.activeBoostTier == 1

    hubs = State.get(:memory_hubs)
    assert hd(hubs)["boostsCount"] == 2
    assert hd(hubs)["boostTier"] == 1
  end

  test "platform id resolution prefers principal then body" do
    assert State.resolve_platform_id(%{"platform" => %{"id" => "plat_1"}}, %{}, %{}, %{}) ==
             "plat_1"

    assert State.resolve_platform_id(nil, %{"platformId" => "plat_body"}, %{}, %{}) == "plat_body"

    assert State.resolve_platform_id(nil, %{}, %{"platformId" => "plat_query"}, %{}) ==
             "plat_query"

    assert State.resolve_platform_id(nil, %{}, %{}, %{"x-platform-id" => "plat_header"}) ==
             "plat_header"
  end
end
