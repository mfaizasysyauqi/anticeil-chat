defmodule AnticeilChatApiWeb.CommunityShopTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Engine.State
  alias AnticeilChatApi.Features.Community.Shop

  setup do
    State.put(:db_ready, true)
    :ok
  end

  test "shop catalog seeds once and filters by category and query" do
    seeded = Shop.get_or_seed_shop_items()
    assert length(seeded) == 11
    assert Enum.all?(seeded, &(&1["isBuiltin"] == true))
    assert Enum.all?(seeded, &(&1["animatedUrl"] != nil))

    again = Shop.get_or_seed_shop_items()
    assert length(again) == 11

    decorations = Shop.get_shop_items(%{"category" => "avatar_decoration"})
    assert Enum.any?(decorations, &(&1["id"] == "froggy_lily"))
    assert Enum.all?(decorations, &(&1["category"] == "avatar_decoration"))

    koi = Shop.get_shop_items(%{"q" => "koi"})
    assert Enum.map(koi, & &1["id"]) == ["koi_serenity"]

    lombAda = Shop.get_shop_items(%{"q" => "tidak-ada"})
    assert lombAda == []
  end

  test "sanitize removes retired, duplicate and media-less items" do
    items = [
      %{"id" => "sakura", "name" => "Sakura", "animatedUrl" => "https://x/s.png"},
      %{"id" => "custom_ok", "name" => "Custom", "animatedUrl" => "https://x/c.png"},
      %{"id" => "custom_ok", "name" => "Duplikat", "animatedUrl" => "https://x/d.png"},
      %{"id" => "no_media", "name" => "No Media"},
      %{"id" => "blocked", "name" => "Miyabi Skin", "animatedUrl" => "https://x/m.png"}
    ]

    sanitized = Shop.sanitize_shop_items(items)
    ids = Enum.map(sanitized, & &1["id"])
    assert ids == ["sakura", "custom_ok"]

    AnticeilChatApi.Core.Kv.set("community_shop_items", items)
    AnticeilChatApi.Core.Kv.set("community_shop_catalog_seeded_v8_discord_play_once", false)

    seeded = Shop.get_or_seed_shop_items()
    refute Enum.any?(seeded, &(&1["id"] == "sakura"))
    assert Enum.any?(seeded, &(&1["id"] == "custom_ok"))
  end

  test "shop item creation and featured updates require platform admin" do
    user = sign_up("shop-admin-user@example.com")
    body = %{"name" => "Item Baru", "animatedUrl" => "https://cdn.example/item.png", "priceDew" => 200}

    assert {:error, 403, _} = Shop.create_shop_item(user["id"], body)

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "shop-admin-user@example.com")
    on_exit(fn -> if previous, do: System.put_env("PLATFORM_ADMIN_EMAILS", previous), else: System.delete_env("PLATFORM_ADMIN_EMAILS") end)

    assert {:error, 400, %{success: false}} =
             Shop.create_shop_item(user["id"], %{"name" => "Tanpa Media"})

    assert {:ok, %{success: true, item: item}} = Shop.create_shop_item(user["id"], body)
    assert item["name"] == "Item Baru"
    assert item["priceDew"] == 200

    stored = Shop.get_or_seed_shop_items()
    assert Enum.any?(stored, &(&1["id"] == item["id"]))

    featured = Shop.get_shop_featured()
    assert length(featured.collections) == 1
    assert featured.featuredItems != []

    assert {:ok, %{success: true}} =
             Shop.update_shop_featured(user["id"], %{"collections" => [%{"id" => "test_collection", "name" => "Test"}]})

    assert hd(Shop.get_shop_featured().collections)["id"] == "test_collection"

    assert {:ok, balance} = Shop.get_shop_balance(user["id"])
    assert balance.dew == 0
  end
end

