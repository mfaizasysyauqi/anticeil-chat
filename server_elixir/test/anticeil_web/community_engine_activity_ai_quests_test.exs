defmodule AnticeilChatApiWeb.CommunityEngineActivityAiQuestsTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Activities
  alias AnticeilChatApi.Features.Community.Engine.{AiSessions, Quests}

  test "activity catalog items can be updated and deleted by their creator" do
    creator = sign_up("act-creator@example.com")
    other = sign_up("act-other@example.com")

    AnticeilChatApi.Core.Kv.set("community_activities_catalog", [
      %{
        "id" => "tool_1",
        "title" => "Lama",
        "creatorId" => creator["id"],
        "developer" => "Creator"
      }
    ])

    assert {:error, 403, _} =
             Activities.update_catalog_item(other["id"], "tool_1", %{"title" => "Nakal"})

    assert {:ok, updated} =
             Activities.update_catalog_item(creator["id"], "tool_1", %{
               "title" => "Baru",
               "creatorId" => "spoofed",
               "serverCount" => "bogus"
             })

    assert updated["title"] == "Baru"
    assert updated["creatorId"] == creator["id"]
    assert updated["developer"] == "Creator"
    assert updated["serverCount"] == "0 Colony"

    assert {:error, 403, _} = Activities.delete_catalog_item(other["id"], "tool_1")
    assert {:ok, %{success: true}} = Activities.delete_catalog_item(creator["id"], "tool_1")
    assert AnticeilChatApi.Core.Kv.get("community_activities_catalog") == []
  end

  test "ai sessions support full lifecycle" do
    user = sign_up("ai-session@example.com")

    assert {:ok, []} = AiSessions.get_sessions(user["id"])

    {:ok, _} =
      AiSessions.create_session(user["id"], %{"id" => "s1", "title" => "Sesi 1", "messages" => []})

    {:ok, _} =
      AiSessions.create_session(user["id"], %{"id" => "s2", "title" => "Sesi 2", "messages" => []})

    {:ok, sessions} = AiSessions.get_sessions(user["id"])
    assert length(sessions) == 2

    {:ok, _} = AiSessions.update_session(user["id"], "s1", %{"title" => "Sesi 1b"})

    assert Enum.find(elem(AiSessions.get_sessions(user["id"]), 1), &(&1["id"] == "s1"))["title"] ==
             "Sesi 1b"

    {:ok, _} =
      AiSessions.update_session_messages(user["id"], "s1", %{
        "messages" => [%{"role" => "user", "content" => "Halo"}],
        "title" => "Judul Otomatis"
      })

    session = Enum.find(elem(AiSessions.get_sessions(user["id"]), 1), &(&1["id"] == "s1"))
    assert length(session["messages"]) == 1
    assert session["title"] == "Judul Otomatis"

    {:ok, _} = AiSessions.pin_session(user["id"], "s1", %{"isPinned" => true})

    assert Enum.find(elem(AiSessions.get_sessions(user["id"]), 1), &(&1["id"] == "s1"))[
             "isPinned"
           ] == true

    {:ok, _} = AiSessions.delete_session_messages(user["id"], "s1")

    assert Enum.find(elem(AiSessions.get_sessions(user["id"]), 1), &(&1["id"] == "s1"))[
             "messages"
           ] == []

    {:ok, _} = AiSessions.delete_session(user["id"], "s1")
    assert length(elem(AiSessions.get_sessions(user["id"]), 1)) == 1
  end

  test "quests are administered and accepted by users" do
    user = sign_up("quest-user@example.com")

    assert {:ok, []} = Quests.get_quests(user["id"])
    assert {:error, 403, _} = Quests.create_quest(user["id"], %{"title" => "Nope"})

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "quest-user@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:ok, %{success: true, quest: quest}} =
             Quests.create_quest(user["id"], %{
               "title" => "Misi Pertama",
               "rewardDew" => 75,
               "target" => 3
             })

    assert quest["rewardDew"] == 75
    assert quest["target"] == 3

    assert {:ok, [listed]} = Quests.get_quests(user["id"])
    assert listed["status"] == "available"

    assert {:ok, %{success: true, quest: accepted}} = Quests.accept_quest(user["id"], quest["id"])
    assert accepted["status"] == "in_progress"

    assert {:ok, [after_accept]} = Quests.get_quests(user["id"])
    assert after_accept["status"] == "in_progress"
    assert after_accept["acceptedAt"] != nil

    assert {:ok, %{success: true}} =
             Quests.update_quest(user["id"], quest["id"], %{"title" => "Misi Diperbarui"})

    assert {:ok, %{success: true, quests: []}} = Quests.delete_quest(user["id"], quest["id"])
    assert {:ok, []} = Quests.get_quests(user["id"])
  end

  test "quest progress completes and claims seasonal dew" do
    user = sign_up("quest-claim@example.com")

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "quest-claim@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:ok, %{quest: quest}} =
             Quests.create_quest(user["id"], %{
               "title" => "Misi Klaim",
               "rewardDew" => 75,
               "target" => 2
             })

    assert {:error, 400, _} = Quests.progress_quest(user["id"], quest["id"], 1)

    {:ok, _} = Quests.accept_quest(user["id"], quest["id"])

    assert {:ok, progress1} = Quests.progress_quest(user["id"], quest["id"], 1)
    assert progress1.quest["status"] == "in_progress"
    assert progress1.quest["progress"] == 1

    assert {:error, 400, _} = Quests.claim_quest(user["id"], quest["id"])

    assert {:ok, progress2} = Quests.progress_quest(user["id"], quest["id"], 5)
    assert progress2.quest["status"] == "completed"
    assert progress2.quest["progress"] == 2

    assert {:ok, claimed} = Quests.claim_quest(user["id"], quest["id"])
    assert claimed.rewardDew == 75
    assert claimed.newBalance.seasonalDew == 75.0

    assert {:ok, claimed_list} = Quests.get_claimed_quests(user["id"])
    assert length(claimed_list) == 1

    assert {:error, 409, _} = Quests.claim_quest(user["id"], quest["id"])

    assert {:error, 404, _} = Quests.claim_quest(user["id"], "quest_tidak_ada")
  end
end
