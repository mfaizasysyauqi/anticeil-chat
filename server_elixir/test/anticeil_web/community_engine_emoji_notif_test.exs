defmodule AnticeilWeb.CommunityEngineEmojiNotifTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.{EmojisStickers, GiftClaim}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Notifications.Preferences

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_community_messages CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_community_messages (
      id VARCHAR(128) PRIMARY KEY,
      channel_id VARCHAR(128),
      sender_id VARCHAR(128),
      sender_name VARCHAR,
      content TEXT,
      attachments JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      engagement_settings JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_members (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      user_id VARCHAR(128),
      role VARCHAR(32),
      joined_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS engagement_settings JSONB|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128)|
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_server_emojis (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR(128),
      code VARCHAR(128),
      url TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_server_stickers (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128),
      name VARCHAR(128),
      url TEXT,
      tags TEXT DEFAULT '[]',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_channel_notifications (
      user_id VARCHAR(128) NOT NULL,
      channel_id VARCHAR(128) NOT NULL,
      level VARCHAR(32) DEFAULT 'all',
      is_muted BOOLEAN DEFAULT FALSE,
      mute_duration VARCHAR(64),
      muted_until TIMESTAMP WITH TIME ZONE,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      PRIMARY KEY (user_id, channel_id)
    )
    """)

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_server_sounds (
      id VARCHAR(128) PRIMARY KEY,
      hub_id VARCHAR(128) NOT NULL,
      name VARCHAR(128) NOT NULL,
      emoji VARCHAR(32) DEFAULT '🔊',
      volume NUMERIC DEFAULT 1.0,
      sound_url TEXT,
      sound_type VARCHAR(64) DEFAULT 'synthesized',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      "TRUNCATE anticeil_community_messages, anticeil_community_hubs, anticeil_community_members, anticeil_community_server_emojis, anticeil_community_server_stickers, anticeil_community_server_sounds, anticeil_channel_notifications CASCADE"
    )

    Repo.query!("""
    CREATE TABLE IF NOT EXISTS anticeil_community_hubs (
      id VARCHAR(128) PRIMARY KEY,
      owner_id VARCHAR(128),
      name VARCHAR,
      engagement_settings JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS engagement_settings JSONB|
    )

    Repo.query!(
      ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS owner_id VARCHAR(128)|
    )

    State.put(:db_ready, true)
    State.put(:memory_messages, %{})
    State.put(:memory_emojis, %{})
    State.put(:memory_stickers, %{})
    :ok
  end

  test "gift attachments can be claimed" do
    claimer = sign_up("gift-claimer@example.com")

    Repo.query!(
      "INSERT INTO anticeil_community_messages (id, channel_id, sender_id, sender_name, content, attachments) VALUES ($1, $2, $3, $4, $5, $6::jsonb)",
      [
        "msg_gift",
        "ch_gift",
        "sender",
        "Sender",
        "Hadiah!",
        Jason.encode!([%{"type" => "gift", "giftData" => %{"claimed" => false}}])
      ]
    )

    result = GiftClaim.claim_gift(claimer["id"], "msg_gift")
    assert result.success == true
    assert is_binary(result.claimedBy)
    assert result.claimedBy != ""

    [[attachments]] =
      Repo.query!("SELECT attachments FROM anticeil_community_messages WHERE id = $1", [
        "msg_gift"
      ]).rows

    attachments = if is_binary(attachments), do: Jason.decode!(attachments), else: attachments
    gift = hd(attachments)
    assert gift["giftData"]["claimed"] == true
    assert gift["giftData"]["claimedBy"] == result.claimedBy
  end

  test "channel and colony notification preferences persist" do
    user = sign_up("notif-user@example.com")
    hub_id = "hub_notif"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name, engagement_settings) VALUES ($1, $2, $3, $4::jsonb)|,
      [hub_id, user["id"], "Notif Hub", Jason.encode!(%{"defaultNotifications" => "mentions"})]
    )

    default_channel = Preferences.get_channel_notification_pref(user["id"], "ch_notif")
    assert default_channel["level"] == "all"
    assert default_channel["isMuted"] == false

    saved_channel =
      Preferences.set_channel_notification_pref(user["id"], "ch_notif", %{
        "level" => "mentions",
        "isMuted" => true,
        "muteDuration" => "1h",
        "mutedUntil" => DateTime.utc_now() |> DateTime.add(3600, :second) |> DateTime.to_iso8601()
      })

    assert saved_channel["success"] == true

    reread_channel = Preferences.get_channel_notification_pref(user["id"], "ch_notif")
    assert reread_channel["level"] == "mentions"
    assert reread_channel["isMuted"] == true

    default_colony = Preferences.get_colony_notification_pref(user["id"], hub_id, "mentions")

    assert default_colony["level"] == "mentions"
    assert default_colony["defaultNotifications"] == "mentions"
    assert default_colony["isDefaultInherited"] == true

    saved_colony =
      Preferences.set_colony_notification_pref(user["id"], hub_id, %{
        "suppressEveryone" => true,
        "suppressRoles" => true
      })

    assert saved_colony["success"] == true

    reread_colony = Preferences.get_colony_notification_pref(user["id"], hub_id)
    assert reread_colony["suppressEveryone"] == true
    assert reread_colony["suppressRoles"] == true
    assert reread_colony["level"] == "all"
  end

  test "hub emojis and stickers are created and listed" do
    owner = sign_up("emoji-owner@example.com")
    outsider = sign_up("emoji-outsider@example.com")
    hub_id = "hub_emoji"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Emoji Hub"]
    )

    Repo.query!(
      ~s|INSERT INTO anticeil_community_members (id, hub_id, user_id, role) VALUES ($1, $2, $3, 'owner')|,
      ["mem_emoji_owner", hub_id, owner["id"]]
    )

    assert {:error, 403, _} =
             EmojisStickers.create_hub_emoji(outsider["id"], hub_id, %{
               "name" => "nope",
               "url" => "https://x/e.png"
             })

    assert {:ok, emoji} =
             EmojisStickers.create_hub_emoji(owner["id"], hub_id, %{
               "name" => "rocket",
               "url" => "https://cdn.example/rocket.png"
             })

    assert emoji["code"] == ":rocket:"

    hub_emojis = EmojisStickers.get_hub_emojis(hub_id)
    assert Enum.any?(hub_emojis, &(&1["name"] == "rocket"))

    usable = EmojisStickers.get_usable_emojis(owner["id"])
    assert usable.crossColonyUnlocked == false
    assert usable.plan == "free"
    assert Enum.any?(usable.emojis, &(&1["name"] == "rocket" and &1["hubName"] == "Emoji Hub"))

    assert {:ok, sticker} =
             EmojisStickers.create_hub_sticker(owner["id"], hub_id, %{
               "name" => "Party",
               "url" => "https://cdn.example/party.png",
               "tags" => ["fun"]
             })

    assert sticker["tags"] == ["fun"]

    stickers = EmojisStickers.get_hub_stickers(hub_id)
    assert Enum.any?(stickers, &(&1["name"] == "Party"))
  end

  test "emojis and stickers can be updated and deleted" do
    owner = sign_up("emoji-edit-owner@example.com")
    hub_id = "hub_emoji_edit"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Emoji Edit Hub"]
    )

    {:ok, emoji} =
      EmojisStickers.create_hub_emoji(owner["id"], hub_id, %{
        "name" => "rocket",
        "url" => "https://x/r.png"
      })

    {:ok, updated_emoji} =
      EmojisStickers.update_hub_emoji(owner["id"], hub_id, emoji["id"], %{"name" => "Rocket Baru"})

    assert updated_emoji["name"] == "rocketbaru"
    assert updated_emoji["code"] == ":rocketbaru:"

    assert {:error, 400, _} =
             EmojisStickers.update_hub_emoji(owner["id"], hub_id, emoji["id"], %{"name" => "!!!"})

    {:ok, _deleted_emoji} = EmojisStickers.delete_hub_emoji(owner["id"], hub_id, emoji["id"])

    assert EmojisStickers.get_hub_emojis(hub_id) == []

    {:ok, sticker} =
      EmojisStickers.create_hub_sticker(owner["id"], hub_id, %{
        "name" => "Party",
        "url" => "https://x/p.png"
      })

    {:ok, updated_sticker} =
      EmojisStickers.update_hub_sticker(owner["id"], hub_id, sticker["id"], %{
        "name" => "Sticker Baru",
        "tags" => ["x"]
      })

    assert updated_sticker["name"] == "Sticker Baru"
    assert updated_sticker["tags"] == ["x"]

    {:ok, _deleted_sticker} =
      EmojisStickers.delete_hub_sticker(owner["id"], hub_id, sticker["id"])

    assert EmojisStickers.get_hub_stickers(hub_id) == []
  end

  test "hub sounds use defaults then persist created and updated sounds" do
    owner = sign_up("sound-owner@example.com")
    hub_id = "hub_sound"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Sound Hub"]
    )

    defaults = EmojisStickers.get_hub_sounds(hub_id)
    assert length(defaults) == 5
    assert Enum.all?(defaults, &(&1["hubId"] == hub_id))

    {:ok, sound} =
      EmojisStickers.create_hub_sound(owner["id"], hub_id, %{
        "name" => "Ding Besar",
        "emoji" => "🔔",
        "volume" => 0.5
      })

    assert sound["name"] == "Ding Besar"

    sounds = EmojisStickers.get_hub_sounds(hub_id)
    assert Enum.any?(sounds, &(&1["name"] == "Ding Besar"))

    {:ok, updated} =
      EmojisStickers.update_hub_sound(owner["id"], hub_id, sound["id"], %{"name" => "Ding Kecil"})

    assert updated["name"] == "Ding Kecil"

    assert {:error, 400, _} =
             EmojisStickers.update_hub_sound(owner["id"], hub_id, sound["id"], %{"name" => "  "})
  end

  test "hub sounds can be played and deleted" do
    owner = sign_up("sound-play-owner@example.com")
    hub_id = "hub_sound_play"

    Repo.query!(
      ~s|INSERT INTO anticeil_community_hubs (id, owner_id, name) VALUES ($1, $2, $3)|,
      [hub_id, owner["id"], "Sound Play Hub"]
    )

    {:ok, sound} =
      EmojisStickers.create_hub_sound(owner["id"], hub_id, %{"name" => "Ding", "emoji" => "🔔"})

    {:ok, played} =
      EmojisStickers.play_hub_sound(
        owner["id"],
        sound["id"],
        %{"name" => "Ding", "channelId" => "dm-#{owner["id"]}"},
        hub_id
      )

    assert played["success"] == true
    assert played["soundId"] == sound["id"]
    assert played["channelId"] == "dm-#{owner["id"]}"

    {:ok, _deleted} = EmojisStickers.delete_hub_sound(owner["id"], hub_id, sound["id"])

    sounds = EmojisStickers.get_hub_sounds(hub_id)
    refute Enum.any?(sounds, &(&1["id"] == sound["id"]))
  end

  test "channel reads are persisted to kv" do
    session = sign_up("read-user@example.com")

    {:ok, result} =
      Anticeil.Features.Community.Engine.ChannelReads.mark_channel_read(
        session["id"],
        "ch_read"
      )

    assert result.success == true

    reads = Anticeil.Core.Kv.get("colony_channel_reads_kv", %{})
    assert reads["#{session["id"]}_ch_read"] != nil
  end

  test "gif search falls back to the built-in catalog" do
    giphy_key = System.get_env("GIPHY_API_KEY")
    tenor_key = System.get_env("TENOR_API_KEY")
    System.delete_env("GIPHY_API_KEY")
    System.delete_env("TENOR_API_KEY")

    on_exit(fn ->
      if giphy_key,
        do: System.put_env("GIPHY_API_KEY", giphy_key),
        else: System.delete_env("GIPHY_API_KEY")

      if tenor_key,
        do: System.put_env("TENOR_API_KEY", tenor_key),
        else: System.delete_env("TENOR_API_KEY")
    end)

    assert length(Anticeil.Features.Community.Gifs.search_gifs("", 5)) == 5

    dances = Anticeil.Features.Community.Gifs.search_gifs("dance", 10)
    assert dances != []

    assert Enum.all?(dances, fn gif ->
             String.contains?(String.downcase(gif["title"] <> " " <> gif["category"]), "dance")
           end)
  end
end
