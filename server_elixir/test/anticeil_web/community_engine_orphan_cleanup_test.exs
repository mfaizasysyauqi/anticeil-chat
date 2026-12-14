defmodule AnticeilWeb.CommunityEngineOrphanCleanupTest do
  use AnticeilWeb.CommunityEngineCase

  alias Anticeil.Features.Community.Engine.Channels
  alias Anticeil.Features.Community.Engine.Purge

  test "orphan colony is purged only when it has no members left" do
    user_a = sign_up("orphan-owner@example.com")
    hub_id = "hub_orphan"

    Repo.query!("INSERT INTO anticeil_community_hubs (id, name) VALUES ($1, $2)", [
      hub_id,
      "Orphan"
    ])

    Repo.query!(
      "INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)",
      ["ch_orphan", hub_id, "umum"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_orphan", "ch_orphan", user_a["id"], "halo"]
    )

    Repo.query!(
      "INSERT INTO anticeil_notifications (id, user_id, hub_id, actor_name, title, is_read) VALUES ($1, $2, $3, 'Tester', 'Notif', FALSE)",
      ["notif_orphan", user_a["id"], hub_id]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_members (id, hub_id, user_id) VALUES ($1, $2, $3)",
      ["mem_orphan_owner", hub_id, user_a["id"]]
    )

    assert Purge.maybe_purge_empty_hub(hub_id) == :not_empty
    assert hub_row_count(hub_id) == 1

    Repo.query!("DELETE FROM anticeil_community_members WHERE hub_id = $1", [hub_id])

    assert {:ok, _} = Purge.maybe_purge_empty_hub(hub_id)
    assert hub_row_count(hub_id) == 0
    assert scalar_count("anticeil_community_channels", "id = 'ch_orphan'") == 0
    assert scalar_count("anticeil_community_messages", "channel_id = 'ch_orphan'") == 0
    assert scalar_count("anticeil_notifications", "id = 'notif_orphan'") == 0
  end

  test "group dm is deleted with its messages when the last member leaves" do
    user_a = sign_up("gdm-a@example.com")
    user_b = sign_up("gdm-b@example.com")

    assert {:ok, channel} =
             Channels.create_channel(user_a["id"], %{
               "id" => "gdm_cleanup",
               "name" => "Grup",
               "isGroupDm" => true,
               "dmUserIds" => [user_a["id"], user_b["id"]]
             })

    assert Enum.sort(channel["dmUserIds"]) == Enum.sort([user_a["id"], user_b["id"]])

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_gdm_cleanup", "gdm_cleanup", user_a["id"], "halo"]
    )

    assert {:ok, _} =
             Channels.update_channel(user_a["id"], "gdm_cleanup", %{
               "dmUserIds" => [user_b["id"]]
             })

    assert scalar_count("anticeil_community_channels", "id = 'gdm_cleanup'") == 1

    assert {:ok, _} =
             Channels.update_channel(user_b["id"], "gdm_cleanup", %{"dmUserIds" => []})

    assert scalar_count("anticeil_community_channels", "id = 'gdm_cleanup'") == 0
    assert scalar_count("anticeil_community_messages", "channel_id = 'gdm_cleanup'") == 0
  end

  test "orphan messages and channel-scoped rows are purged" do
    user_a = sign_up("orphan-msg-a@example.com")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_orphan_cleanup", "ch_missing", user_a["id"], "yatim"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_channel_reads (user_id, channel_id) VALUES ($1, $2)",
      [user_a["id"], "ch_missing"]
    )

    Repo.query!(
      "INSERT INTO anticeil_notifications (id, user_id, channel_id, actor_name, title, is_read) VALUES ($1, $2, $3, 'Tester', 'Notif', FALSE)",
      ["notif_orphan_cleanup", user_a["id"], "ch_missing"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_channels (id, hub_id, name) VALUES ($1, $2, $3)",
      ["ch_orphan_hub", "hub_missing", "umum"]
    )

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, content) VALUES ($1, $2, $3, $4)",
      ["msg_orphan_hub", "ch_orphan_hub", user_a["id"], "yatim"]
    )

    result = Purge.purge_orphans()
    assert result.orphanMessagesPurged >= 1
    assert result.orphanChannelsPurged >= 1
    assert scalar_count("anticeil_community_messages", "id = 'msg_orphan_cleanup'") == 0
    assert scalar_count("anticeil_community_channels", "id = 'ch_orphan_hub'") == 0
    assert scalar_count("anticeil_community_messages", "id = 'msg_orphan_hub'") == 0
    assert scalar_count("anticeil_community_channel_reads", "channel_id = 'ch_missing'") == 0
    assert scalar_count("anticeil_notifications", "id = 'notif_orphan_cleanup'") == 0
  end

  defp hub_row_count(hub_id) do
    Repo.query!("SELECT COUNT(*)::int FROM anticeil_community_hubs WHERE id = $1", [hub_id]).rows
    |> List.first()
    |> List.first()
  end

  defp scalar_count(table, condition) do
    Repo.query!("SELECT COUNT(*)::int FROM #{table} WHERE #{condition}")
    |> Map.get(:rows)
    |> List.first()
    |> List.first()
  end
end
