defmodule AnticeilWeb.CommunityShopTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Shop
  alias Anticeil.Features.Community.Shop.Catalog
  alias Anticeil.Features.Community.Engine.ShopAdmin

  setup do
    State.put(:db_ready, true)
    :ok
  end

  test "shop catalog seeds once and filters by category and query" do
    expected_count = length(Catalog.initial_shop_items())
    seeded = Shop.get_or_seed_shop_items()
    assert length(seeded) == expected_count
    assert Enum.all?(seeded, &(&1["isBuiltin"] == true))
    assert Enum.all?(seeded, &(&1["animatedUrl"] != nil))

    again = Shop.get_or_seed_shop_items()
    assert length(again) == expected_count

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

    Anticeil.Core.Kv.set("community_shop_items", items)
    Anticeil.Core.Kv.set("community_shop_catalog_seeded_v8_discord_play_once", false)

    seeded = Shop.get_or_seed_shop_items()
    refute Enum.any?(seeded, &(&1["id"] == "sakura"))
    assert Enum.any?(seeded, &(&1["id"] == "custom_ok"))
  end

  test "shop item creation and featured updates require platform admin" do
    user = sign_up("shop-admin-user@example.com")

    body = %{
      "name" => "Item Baru",
      "animatedUrl" => "https://cdn.example/item.png",
      "priceDew" => 200
    }

    assert {:error, 403, _} = Shop.create_shop_item(user["id"], body)

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "shop-admin-user@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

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
             Shop.update_shop_featured(user["id"], %{
               "collections" => [%{"id" => "test_collection", "name" => "Test"}]
             })

    assert hd(Shop.get_shop_featured().collections)["id"] == "test_collection"

    assert {:ok, balance} = Shop.get_shop_balance(user["id"])
    assert balance.dew == 0
  end

  test "shop items can be bought with dew, tracked in inventory and wishlisted" do
    user = sign_up("shop-buy@example.com")
    Anticeil.Features.Billing.Dew.credit_paid_dew(user["id"], 500)

    assert {:ok, result} =
             Shop.purchase_shop_item(user["id"], %{"itemId" => "gilded_botanical_frame"})

    assert result.success == true
    assert result.newBalance.paidDew == 360.0
    assert result.item["id"] == "gilded_botanical_frame"

    assert {:ok, again} =
             Shop.purchase_shop_item(user["id"], %{"itemId" => "gilded_botanical_frame"})

    assert again[:alreadyOwned] == true

    assert {:ok, inventory} = Shop.get_shop_inventory(user["id"])
    assert length(inventory) == 1

    assert {:ok, wish} = Shop.toggle_shop_wishlist(user["id"], "gilded_botanical_frame")
    assert wish.isWishlisted == true

    assert {:ok, wishlist} = Shop.get_shop_wishlist(user["id"])
    assert length(wishlist) == 1

    assert {:ok, unwish} = Shop.toggle_shop_wishlist(user["id"], "gilded_botanical_frame")
    assert unwish.isWishlisted == false
  end

  test "shop purchases reject wrong currency and insufficient dew" do
    user = sign_up("shop-buy2@example.com")

    assert {:ok, result} = Shop.purchase_shop_item(user["id"], %{"itemId" => "froggy_lily"})
    assert result.success == false
    assert result.error == "INSUFFICIENT_DEW"

    assert {:error, 400, _} =
             Shop.purchase_shop_item(user["id"], %{"itemId" => "froggy_lily", "currency" => "idr"})

    Anticeil.Core.Kv.set("community_shop_items", [
      %{
        "id" => "idr_only",
        "name" => "IDR Only",
        "allowDew" => false,
        "priceIdr" => 10_000,
        "animatedUrl" => "https://cdn.example/a.png"
      }
    ])

    assert {:error, 400, _} =
             Shop.purchase_shop_item(user["id"], %{"itemId" => "idr_only", "currency" => "dew"})

    assert {:error, 401, _} = Shop.purchase_shop_item(nil, %{"itemId" => "froggy_lily"})
  end

  test "shop balance top-up requires platform admin" do
    user = sign_up("shop-topup@example.com")

    assert {:error, 403, _} = Shop.topup_shop_balance(user["id"], %{"amount" => 100})

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "shop-topup@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:ok, %{success: true, balance: balance}} =
             Shop.topup_shop_balance(user["id"], %{"amount" => 100})

    assert balance.paidDew == 100.0
  end

  test "equipping owned items patches the profile" do
    user = sign_up("shop-equip@example.com")

    Anticeil.Core.Kv.set("community_shop_inventory_#{user["id"]}", [
      %{
        "id" => "froggy_lily",
        "name" => "Pond Sprout",
        "category" => "avatar_decoration",
        "animatedUrl" => "https://cdn.example/lily.png"
      }
    ])

    assert {:ok, result} = Shop.equip_item(user["id"], %{"itemId" => "froggy_lily"})
    assert result.success == true
    assert result.slot == "avatarDecoration"
    assert result.profile["avatarDecoration"] == "froggy_lily"

    assert result.profile["customCosmeticUrls"]["avatarDecoration"] ==
             "https://cdn.example/lily.png"

    kv = Anticeil.Core.Kv.get("user_profile_kv_#{user["id"]}")
    assert kv["widgets"]["avatarDecoration"] == "froggy_lily"

    assert {:error, 403, %{error: "ITEM_NOT_OWNED"}} =
             Shop.equip_item(user["id"], %{"itemId" => "koi_serenity"})

    assert {:error, 400, _} = Shop.equip_item(user["id"], %{})
    assert {:error, 401, _} = Shop.equip_item(nil, %{"itemId" => "froggy_lily"})

    assert {:ok, %{slot: "theme"}} =
             Shop.equip_item(user["id"], %{"itemId" => "none", "slot" => "theme"})
  end

  test "global categories and community apps require platform admin" do
    user = sign_up("cat-admin@example.com")

    assert {:error, 403, _} = ShopAdmin.create_category(user["id"], %{"name" => "Global Cat"})

    previous = System.get_env("PLATFORM_ADMIN_EMAILS")
    System.put_env("PLATFORM_ADMIN_EMAILS", "cat-admin@example.com")

    on_exit(fn ->
      if previous,
        do: System.put_env("PLATFORM_ADMIN_EMAILS", previous),
        else: System.delete_env("PLATFORM_ADMIN_EMAILS")
    end)

    assert {:ok, category} = ShopAdmin.create_category(user["id"], %{"name" => "Global Cat"})
    assert [found] = ShopAdmin.get_categories("global")
    assert found["id"] == category["id"]

    assert {:ok, _} =
             ShopAdmin.update_category(user["id"], category["id"], %{"name" => "Renamed"})

    assert hd(ShopAdmin.get_categories("global"))["name"] == "Renamed"

    assert {:ok, _} = ShopAdmin.delete_category(user["id"], category["id"])
    assert ShopAdmin.get_categories("global") == []

    assert {:ok, app} =
             ShopAdmin.create_community_app(user["id"], %{"id" => "app1", "name" => "App 1"})

    assert app["id"] == "app1"
    assert hd(ShopAdmin.get_community_apps())["id"] == "app1"

    assert {:ok, _} = ShopAdmin.update_community_app(user["id"], "app1", %{"name" => "App 1b"})
    assert hd(ShopAdmin.get_community_apps())["name"] == "App 1b"

    assert {:ok, _} = ShopAdmin.delete_community_app(user["id"], "app1")
    assert ShopAdmin.get_community_apps() == []

    Anticeil.Core.Kv.set("community_colonies", [
      %{"id" => "c1", "installedAntApps" => [%{"id" => "app1"}]},
      %{"id" => "c2", "installedAntApps" => []}
    ])

    assert ShopAdmin.count_app_colonies_from_kv("app1") == 1
  end
end
