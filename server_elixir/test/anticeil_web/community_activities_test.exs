defmodule AnticeilChatApiWeb.CommunityActivitiesTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Community.Activities
  alias AnticeilChatApi.Core.Kv

  test "og raster url conversion handles svg, data and relative paths" do
    assert Activities.to_og_raster_url("https://cdn.example/a.png") == "https://cdn.example/a.png"
    assert Activities.to_og_raster_url("data:image/png;base64,abc") == nil
    assert Activities.to_og_raster_url("https://cdn.example/a.svg") == nil

    assert Activities.to_og_raster_url("/images/apps/anticeil-flow-banner.svg") ==
             "/images/apps/anticeil-flow-banner.png"

    assert Activities.to_og_raster_url("images/a.png", "https://app.anticeil.com") ==
             "https://app.anticeil.com/images/a.png"

    assert Activities.to_og_raster_url(nil) == nil
  end

  test "catalog items are normalized with colony counts" do
    Kv.set("community_activities_catalog", [
      %{
        "id" => "chess",
        "title" => "Chess",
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
      %{"id" => "c1", "installedApps" => [%{"id" => "myapp"}]},
      %{"id" => "c2", "installedApps" => []}
    ])

    catalog = Activities.get_catalog()
    chess = Enum.find(catalog, &(&1["id"] == "chess"))
    myapp = Enum.find(catalog, &(&1["id"] == "myapp"))

    assert chess["developer"] == "Anticeil Official"
    assert chess["bannerImage"] == "/images/apps/anticeil-chess-banner.svg"
    assert myapp["colonyCount"] == 1
    assert myapp["serverCount"] == "1 Colony"
    assert myapp["developer"] == "Someone"

    missing_builtin = Activities.get_catalog_by_id("whiteboard")
    assert missing_builtin["bannerImage"] == "/images/apps/jamspace-whiteboard-banner.svg"
    assert missing_builtin["colonyCount"] == 0
  end

  test "catalog items can be created by authenticated users" do
    user = sign_up("activity-creator@example.com")

    assert {:error, 401, _} = Activities.create_catalog_item(nil, %{"title" => "X"})

    assert {:ok, created} =
             Activities.create_catalog_item(user["id"], %{
               "id" => "tool_x",
               "title" => "Tool X",
               "serverCount" => "bogus"
             })

    assert created["id"] == "tool_x"
    assert created["creatorId"] == user["id"]
    assert created["serverCount"] == "0 Colony"

    assert {:ok, _updated} =
             Activities.create_catalog_item(user["id"], %{
               "id" => "tool_x",
               "title" => "Tool X v2"
             })

    stored = Kv.get("community_activities_catalog", [])
    assert length(Enum.filter(stored, &(&1["id"] == "tool_x"))) == 1
    assert hd(Enum.filter(stored, &(&1["id"] == "tool_x")))["title"] == "Tool X v2"
  end

  test "og page injects activity metadata into the template" do
    html = Activities.render_og_page("https://app.anticeil.com", "/activities?app=chess", "chess")

    assert html =~ "<title>"
    assert html =~ "Anticeil Chess"
    assert html =~ "og:title"
    assert html =~ "https://app.anticeil.com/activities?app=chess"
  end
end
