defmodule AnticeilChatApiWeb.ProfileStoreTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Core.Kv
  alias AnticeilChatApi.Features.Users.ProfileStore

  setup do
    Repo.query!("DROP TABLE IF EXISTS anticeil_user_profiles CASCADE")

    Repo.query!("""
    CREATE TABLE anticeil_user_profiles (
      user_id VARCHAR(128) PRIMARY KEY,
      bio TEXT DEFAULT 'Your life in one sentence',
      pronouns VARCHAR(64) DEFAULT '',
      banner_color VARCHAR(32) DEFAULT '#5c4d44',
      banner_url TEXT,
      avatar_url TEXT,
      status_thought TEXT DEFAULT 'Shower thought?',
      widgets JSONB DEFAULT '{}'::jsonb,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
    """)

    :ok
  end

  test "profile fields and widgets persist to db and kv" do
    user = sign_up("profile-store@example.com")

    payload =
      ProfileStore.persist_full(user["id"], %{
        bio: "Halo dunia",
        pronouns: "dia",
        bannerColor: "#123456",
        widgets: %{"nameplate" => "gold", "wishlist" => ["item_1"]}
      })

    assert payload["bio"] == "Halo dunia"
    assert payload["pronouns"] == "dia"
    assert payload["bannerColor"] == "#123456"
    assert payload["nameplate"] == "gold"

    [[db_bio, db_color]] =
      Repo.query!("SELECT bio, banner_color FROM anticeil_user_profiles WHERE user_id = $1", [
        user["id"]
      ]).rows

    assert db_bio == "Halo dunia"
    assert db_color == "#123456"

    kv = Kv.get("user_profile_kv_#{user["id"]}")
    assert kv["bio"] == "Halo dunia"
    assert kv["widgets"]["nameplate"] == "gold"
    assert Kv.get("community_shop_wishlist_#{user["id"]}") == ["item_1"]

    updated =
      ProfileStore.persist_full(user["id"], %{
        phoneNumber: "081234",
        theme: "royal",
        customStatus: "Fokus"
      })

    assert updated["phoneNumber"] == "081234"
    assert updated["theme"] == "royal"
    assert updated["customStatus"] == "Fokus"
    assert updated["widgets"]["nameplate"] == "gold"
  end

  test "load profile payload defaults and public connections are sanitized" do
    user = sign_up("profile-load@example.com")
    payload = ProfileStore.load_profile_payload(user["id"])
    assert payload["bio"] == ""
    assert payload["bannerColor"] == "#5c4d44"
    assert payload["theme"] == "teal"

    sanitized =
      ProfileStore.sanitize_public_connections([
        %{
          "id" => "c1",
          "platformId" => "github",
          "accountName" => "octocat",
          "verified" => true,
          "displayOnProfile" => false
        },
        "bukan-map",
        nil
      ])

    assert length(sanitized) == 1
    assert hd(sanitized)["platformName"] == "github"
    assert hd(sanitized)["displayName"] == "octocat"
    assert hd(sanitized)["displayOnProfile"] == false
    assert hd(sanitized)["displayStatus"] == true
  end
end

