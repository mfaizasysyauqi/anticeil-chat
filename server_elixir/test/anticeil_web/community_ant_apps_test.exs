defmodule AnticeilWeb.CommunityAntAppsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.AntApps.Presentation.AntApps
  alias Anticeil.Core.Kv

  setup do
    catalog = Kv.get("community_ant_apps_catalog")
    colonies = Kv.get("community_colonies")

    on_exit(fn ->
      Kv.set("community_ant_apps_catalog", catalog || [])
      Kv.set("community_colonies", colonies || [])
    end)

    :ok
  end

  test "og raster url conversion handles svg, data and relative paths" do
    assert AntApps.to_og_raster_url("https://cdn.example/a.png") == "https://cdn.example/a.png"
    assert AntApps.to_og_raster_url("data:image/png;base64,abc") == nil
    assert AntApps.to_og_raster_url("https://cdn.example/a.svg") == nil

    assert AntApps.to_og_raster_url("/images/apps/anticeil-flow-banner.svg") ==
             "/images/apps/anticeil-flow-banner.png"

    assert AntApps.to_og_raster_url("images/a.png", "https://app.anticeil.com") ==
             "https://app.anticeil.com/images/a.png"

    assert AntApps.to_og_raster_url(nil) == nil
  end

  test "catalog items are normalized with colony counts" do
    Kv.set("community_ant_apps_catalog", [
      %{
        "id" => "gilded-chess",
        "title" => "Gilded Chess",
        "developer" => "Anticeil Native",
        "bannerImage" => "https://images.unsplash.com/photo.jpg"
      },
      %{
        "id" => "myapp",
        "title" => "My App",
        "developer" => "Someone",
        "bannerImage" => "https://cdn.example/app.png"
      }
    ])

    Kv.set("community_colonies", [
      %{"id" => "c1", "installedAntApps" => [%{"id" => "myapp"}]},
      %{"id" => "c2", "installedAntApps" => []}
    ])

    catalog = AntApps.get_catalog()
    chess = Enum.find(catalog, &(&1["id"] == "gilded-chess"))
    myapp = Enum.find(catalog, &(&1["id"] == "myapp"))

    assert chess["developer"] == "Anticeil Official"
    assert chess["bannerImage"] == "/images/apps/gilded-chess-banner.png"
    assert myapp["colonyCount"] == 1
    assert myapp["serverCount"] == "1 Colony"
    assert myapp["developer"] == "Someone"

    missing_builtin = AntApps.get_catalog_by_id("whiteboard")
    assert missing_builtin["bannerImage"] == "/images/apps/jamspace-whiteboard-banner.png"
    assert missing_builtin["colonyCount"] == 0
  end

  test "builtin Studio item is always present in the catalog" do
    Kv.set("community_ant_apps_catalog", [])

    studio =
      Anticeil.Features.AntApps.Presentation.AntApps.get_catalog()
      |> Enum.find(&(&1["id"] == "anticeil-studio"))

    assert studio["title"] == "Clip Studio"
    assert studio["bannerImage"] == "/images/apps/clip-studio-banner.png"
  end

  test "builtin Studio metadata overrides a stale catalog entry" do
    Kv.set("community_ant_apps_catalog", [
      %{
        "id" => "anticeil-studio",
        "title" => "Anticeil Studio",
        "bannerImage" => "/images/apps/anticeil-studio-banner.svg",
        "fieldTambahan" => "dibiarkan"
      }
    ])

    studio =
      Anticeil.Features.AntApps.Presentation.AntApps.get_catalog()
      |> Enum.find(&(&1["id"] == "anticeil-studio"))

    assert studio["title"] == "Clip Studio"
    assert studio["bannerImage"] == "/images/apps/clip-studio-banner.png"
    assert studio["fieldTambahan"] == "dibiarkan"
  end

  test "catalog items can be created by authenticated users" do
    user = sign_up("antapp-creator@example.com")

    assert {:error, 401, _} = AntApps.create_catalog_item(nil, %{"title" => "X"})

    assert {:ok, created} =
             AntApps.create_catalog_item(user["id"], %{
               "id" => "tool_x",
               "title" => "Tool X",
               "serverCount" => "bogus"
             })

    assert created["id"] == "tool_x"
    assert created["creatorId"] == user["id"]
    assert created["serverCount"] == "0 Colony"

    assert {:ok, _updated} =
             AntApps.create_catalog_item(user["id"], %{
               "id" => "tool_x",
               "title" => "Tool X v2"
             })

    stored = Kv.get("community_ant_apps_catalog", [])
    assert length(Enum.filter(stored, &(&1["id"] == "tool_x"))) == 1
    assert hd(Enum.filter(stored, &(&1["id"] == "tool_x")))["title"] == "Tool X v2"
  end

  test "og page injects antapp metadata into the template" do
    html = AntApps.render_og_page("https://app.anticeil.com", "/antapps?app=gilded-chess", "gilded-chess")

    assert html =~ "<title>"
    assert html =~ "Gilded Chess"
    assert html =~ "og:title"
    assert html =~ "https://app.anticeil.com/antapps?app=gilded-chess"
  end
end
