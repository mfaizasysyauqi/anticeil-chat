defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityShopGamesController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Core.{Db, Kv, Users}
  alias Anticeil.Features.Badges.Preferences
  alias Anticeil.Features.Community.Runtime.LiveActivity
  alias Anticeil.Features.Users.Permissions.Settings
  alias Anticeil.Features.Users.ProfileStore

  def update_shop_item(conn, %{"itemId" => item_id} = body) do
    with_user(conn, fn caller_id, conn ->
      if not Users.is_official_platform_admin?(caller_id) do
        conn
        |> put_status(403)
        |> json(%{
          error: "FORBIDDEN",
          message: "Hanya administrator resmi Anticeil yang dapat mengubah katalog shop."
        })
      else
        list = Kv.get("community_shop_items", [])
        items = if is_list(list), do: list, else: []
        index = Enum.find_index(items, &(is_map(&1) and &1["id"] == item_id))
        existing = if index, do: Enum.at(items, index), else: %{}

        if is_nil(index) and body["name"] in [nil, ""] do
          json(conn, %{success: false, message: "Item tidak ditemukan di Shop."})
        else
          allow_dew =
            if Map.has_key?(body, "allowDew"),
              do: body["allowDew"] == true,
              else: existing["allowDew"] != false

          price_dew =
            if allow_dew,
              do: to_number(body["priceDew"] || body["priceOrbs"] || existing["priceDew"] || 160),
              else: 0

          price_idr =
            if allow_dew,
              do: 0,
              else: to_number(body["priceIdr"] || existing["priceIdr"] || 45_000)

          static_src =
            cond do
              Map.has_key?(body, "staticFrameSrc") -> body["staticFrameSrc"] || nil
              Map.has_key?(body, "staticImageUrl") -> body["staticImageUrl"] || nil
              true -> existing["staticFrameSrc"] || existing["staticImageUrl"]
            end

          primary_asset =
            body["animatedUrl"] || body["gifUrl"] || body["previewIcon"] || body["bannerUrl"] ||
              existing["animatedUrl"] || existing["gifUrl"] || existing["previewIcon"] ||
              existing["bannerUrl"] || ""

          paid_only =
            if allow_dew do
              value =
                if Map.has_key?(body, "paidOnly"),
                  do: body["paidOnly"],
                  else: existing["paidOnly"]

              value == true
            else
              false
            end

          updated_item =
            existing
            |> Map.merge(body)
            |> Map.put("id", item_id)
            |> Map.put("allowDew", allow_dew)
            |> Map.put("paidOnly", paid_only)
            |> Map.put("priceIdr", price_idr)
            |> Map.put("priceDew", price_dew)
            |> Map.put("priceOrbs", price_dew)
            |> Map.put(
              "animatedUrl",
              if(primary_asset == "", do: existing["animatedUrl"], else: primary_asset)
            )
            |> Map.put(
              "gifUrl",
              body["gifUrl"] || if(primary_asset == "", do: nil, else: primary_asset) ||
                existing["gifUrl"]
            )
            |> Map.put(
              "webpUrl",
              if(Map.has_key?(body, "webpUrl"),
                do: body["webpUrl"] || nil,
                else: existing["webpUrl"]
              )
            )
            |> Map.put("staticFrameSrc", static_src)
            |> Map.put("staticImageUrl", static_src)
            |> Map.put(
              "videoUrl",
              if(Map.has_key?(body, "videoUrl"),
                do: body["videoUrl"] || nil,
                else: existing["videoUrl"]
              )
            )

          next_items =
            if index do
              List.replace_at(items, index, updated_item)
            else
              [updated_item | items]
            end

          Kv.set("community_shop_items", next_items)

          json(conn, %{success: true, message: "Item berhasil diperbarui!", item: updated_item})
        end
      end
    end)
  end

  def games_index(conn, _params) do
    with_user(conn, fn user_id, conn ->
      list = Kv.get("community_games_#{user_id}", [])
      json(conn, if(is_list(list), do: list, else: []))
    end)
  end

  def create_game(conn, body) do
    with_user(conn, fn user_id, conn ->
      key = "community_games_#{user_id}"
      list = Kv.get(key, [])
      new_game = Map.put(body, "id", body["id"] || "game_#{System.system_time(:millisecond)}")
      Kv.set(key, [new_game | if(is_list(list), do: list, else: [])])

      if new_game["name"] do
        Preferences.record_badge_telemetry(user_id, %{
          "kind" => "game",
          "deltaSeconds" => 0,
          "gameName" => to_string(new_game["name"])
        })
      end

      json(conn, new_game)
    end)
  end

  def update_game(conn, %{"id" => id} = body) do
    with_user(conn, fn user_id, conn ->
      key = "community_games_#{user_id}"
      list = Kv.get(key, [])

      Kv.set(
        key,
        if(is_list(list),
          do:
            Enum.map(list, fn game ->
              if is_map(game) and game["id"] == id, do: Map.merge(game, body), else: game
            end),
          else: []
        )
      )

      json(conn, %{success: true})
    end)
  end

  def delete_game(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      key = "community_games_#{user_id}"
      list = Kv.get(key, [])

      Kv.set(
        key,
        if(is_list(list), do: Enum.reject(list, &(is_map(&1) and &1["id"] == id)), else: [])
      )

      json(conn, %{success: true})
    end)
  end

  def get_activity(conn, params) do
    auth_user_id = principal_user_id(conn.assigns[:principal])
    requested_id = (params["userId"] || auth_user_id || "") |> to_string() |> String.trim()

    if requested_id in ["", "default-user", "me"] do
      json(conn, nil)
    else
      if requested_id != auth_user_id do
        %{privacy: privacy, activityPrivacy: activity_privacy} =
          Settings.get_user_privacy_and_activity_settings(requested_id)

        colony_id = (params["colonyId"] || "") |> to_string() |> String.trim()

        cond do
          not activity_privacy.shareMyActivity or not privacy.showProfileActivity ->
            json(conn, nil)

          get_in(ProfileStore.get_widgets(requested_id), ["showActivity"]) == false ->
            json(conn, nil)

          colony_id != "" and get_in(activity_privacy.colonyPrivacyMap, [colony_id]) == false ->
            json(conn, nil)

          true ->
            json(conn, LiveActivity.get(requested_id))
        end
      else
        json(conn, LiveActivity.get(requested_id))
      end
    end
  end

  def put_activity(conn, body) do
    with_user(conn, fn user_id, conn ->
      %{privacy: privacy, activityPrivacy: activity_privacy} =
        Settings.get_user_privacy_and_activity_settings(user_id)

      if activity_privacy.shareMyActivity == false do
        LiveActivity.clear(user_id)
        json(conn, %{success: true, hiddenByPrivacy: true, activity: nil})
      else
        activity =
          if is_map(body) and body["title"] not in [nil, ""] do
            LiveActivity.put(user_id, %{
              "appId" => body["appId"] || nil,
              "title" => to_string(body["title"]),
              "subtitle" => to_string(body["subtitle"] || ""),
              "icon" => to_string(body["icon"] || ""),
              "type" => to_string(body["type"] || "app")
            })
          end

        if is_nil(activity), do: LiveActivity.clear(user_id)

        if activity != nil and privacy.useDataForImprovement != false do
          Preferences.record_badge_telemetry(user_id, %{
            "kind" => "game",
            "deltaSeconds" => 0,
            "gameName" => activity["title"],
            "appId" => activity["appId"]
          })
        end

        json(conn, %{success: true, activity: activity})
      end
    end)
  end

  def touch_activity(conn, _body) do
    with_user(conn, fn user_id, conn ->
      json(conn, %{success: true, activity: LiveActivity.touch(user_id)})
    end)
  end

  def delete_message_request(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      key = "community_message_requests_#{user_id}"
      list = Kv.get(key, [])

      Kv.set(
        key,
        if(is_list(list), do: Enum.reject(list, &(is_map(&1) and &1["id"] == id)), else: [])
      )

      json(conn, %{success: true, id: id})
    end)
  end

  def delete_notification(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      Db.query("DELETE FROM anticeil_notifications WHERE id = $1 AND user_id = $2", [id, user_id])
      key = "community_notifications_#{user_id}"
      list = Kv.get(key, [])

      Kv.set(
        key,
        if(is_list(list), do: Enum.reject(list, &(is_map(&1) and &1["id"] == id)), else: [])
      )

      json(conn, %{success: true, id: id})
    end)
  end

  def clear_notifications(conn, _params) do
    with_user(conn, fn user_id, conn ->
      Db.query("DELETE FROM anticeil_notifications WHERE user_id = $1", [user_id])
      Kv.set("community_notifications_#{user_id}", [])
      json(conn, %{success: true})
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0
end
