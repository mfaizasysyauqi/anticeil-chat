defmodule AnticeilWeb.CommunityEngineHubAccessTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.HubAccess

  setup do
    for table <- [
          "anticeil_community_hubs",
          "anticeil_community_members",
          "anticeil_community_join_requests"
        ] do
      Repo.query!("DROP TABLE IF EXISTS #{table} CASCADE")
    end

    Repo.query!("""
    CREATE TABLE anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      access_settings TEXT,
      is_public BOOLEAN DEFAULT TRUE,
      visibility VARCHAR DEFAULT 'public',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      role_label VARCHAR,
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      UNIQUE (hub_id, user_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE anticeil_community_join_requests (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      user_id VARCHAR(128) NOT NULL,
      user_name VARCHAR(256) NOT NULL,
      user_avatar TEXT,
      answers TEXT DEFAULT '{}',
      status VARCHAR(32) DEFAULT 'pending',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_audit_log (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      action VARCHAR,
      actor_id VARCHAR(128),
      actor_name VARCHAR,
      actor_avatar VARCHAR,
      target_id VARCHAR(128),
      target_name VARCHAR,
      details JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_hubs, anticeil_community_members, anticeil_community_join_requests, anticeil_community_audit_log CASCADE"
    )

    :ok
  end

  test "access settings have defaults and persist updates" do
    hub_id = "hub_access"
    insert_hub(hub_id, sign_up("access-owner@example.com"))

    defaults = HubAccess.get_access(hub_id)
    assert defaults["joinMethod"] == "invite_only"
    assert length(defaults["rules"]) == 3
    assert defaults["screeningQuestions"] == defaults["questions"]

    assert {:ok, result} =
             HubAccess.update_access(hub_id, %{
               "joinMethod" => "discoverable",
               "ageRestricted" => true,
               "questions" => ["Q1?"]
             })

    assert result.isPublic == true
    assert result.visibility == "public"
    assert result.accessSettings["screeningQuestions"] == ["Q1?"]

    reread = HubAccess.get_access(hub_id)
    assert reread["joinMethod"] == "discoverable"
    assert reread["ageRestricted"] == true
    assert reread["questions"] == ["Q1?"]
  end

  test "applications can be submitted, listed, approved and rejected" do
    owner = sign_up("app-owner@example.com")
    applicant = sign_up("app-applicant@example.com")
    outsider = sign_up("app-outsider@example.com")
    hub_id = "hub_app"
    insert_hub(hub_id, owner)

    assert {:ok, submitted} =
             HubAccess.create_join_request(applicant["id"], hub_id, %{
               "userName" => "Applicant",
               "answers" => %{"q1" => "Karena seru"}
             })

    request_id = submitted.joinRequest["id"]
    assert submitted.joinRequest["status"] == "pending"

    assert {:error, 403, _} = HubAccess.get_join_requests(outsider["id"], hub_id)

    assert {:ok, listed} = HubAccess.get_join_requests(owner["id"], hub_id)
    assert length(listed) == 1
    assert hd(listed)["answers"] == %{"q1" => "Karena seru"}

    assert {:ok, %{success: true}} = HubAccess.approve_join_request(owner["id"], hub_id, request_id)

    [[member_count]] =
      Repo.query!(
        "SELECT COUNT(*) FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2",
        [
          hub_id,
          applicant["id"]
        ]
      ).rows

    assert member_count == 1

    [[status]] =
      Repo.query!("SELECT status FROM anticeil_community_join_requests WHERE id = $1", [request_id]).rows

    assert status == "approved"

    assert {:ok, second} =
             HubAccess.create_join_request(outsider["id"], hub_id, %{"userName" => "Outsider"})

    second_id = second.joinRequest["id"]
    assert {:ok, %{success: true}} = HubAccess.reject_join_request(owner["id"], hub_id, second_id)

    [[rejected]] =
      Repo.query!("SELECT status FROM anticeil_community_join_requests WHERE id = $1", [second_id]).rows

    assert rejected == "rejected"

    assert {:error, 404, _} = HubAccess.approve_join_request(owner["id"], hub_id, "app_missing")
  end

  defp insert_hub(hub_id, owner) do
    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Hub #{hub_id}"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_#{hub_id}", hub_id, owner["id"]]
    )
  end
end
