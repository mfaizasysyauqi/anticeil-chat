defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityWidgetController do
  use AnticeilWeb, :controller

  alias Anticeil.Core.{Db, Kv, Users}
  alias Anticeil.Features.Community.Runtime.LiveActivity
  alias Anticeil.Features.Users.Permissions.Settings

  def widget_json(conn, %{"id" => id}) do
    case build_widget_payload(id) do
      nil ->
        conn |> put_status(404) |> json(%{error: "Colony not found"})

      %{"disabled" => true} ->
        conn |> put_status(403) |> json(%{error: "Widget Disabled"})

      data ->
        json(conn, data)
    end
  end

  def activity_feed(conn, %{"id" => id}) do
    hub_row =
      case Db.query(
             "SELECT id, owner_id, engagement_settings FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
             [id]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    if hub_row do
      eng = parse_json(hub_row["engagement_settings"], %{})

      if eng["activityFeedEnabled"] == false do
        json(conn, %{enabled: false, colonyId: id, items: []})
      else
        member_ids =
          case Db.query(
                 """
                 SELECT m.user_id,
                     COALESCE(NULLIF(TRIM(CONCAT(ui."firstName", ' ', ui."lastName")), ''), ui.email, 'Anggota') AS display_name,
                     ui."imageUrl" AS avatar
                  FROM anticeil_community_members m
                  LEFT JOIN "user" u ON u.id = m.user_id
                  LEFT JOIN "user_identity" ui ON ui.id = u."identityId"
                  WHERE m.hub_id = $1
                 """,
                 [id]
               ) do
            {:ok, rows} ->
              Enum.map(rows, fn r ->
                %{
                  id: to_string(r["user_id"]),
                  name: r["display_name"] || "Anggota",
                  avatar: r["avatar"] || nil
                }
              end)

            _ ->
              []
          end

        json(conn, build_activity_feed_items(conn, id, member_ids))
      end
    else
      kv_hubs = Kv.get("colony_hubs_kv", [])

      mem_hub =
        if is_list(kv_hubs), do: Enum.find(kv_hubs, &(is_map(&1) and &1["id"] == id)), else: nil

      if is_nil(mem_hub) do
        conn |> put_status(404) |> json(%{error: "Colony not found", enabled: false, items: []})
      else
        eng =
          if is_map(mem_hub["engagementSettings"]), do: mem_hub["engagementSettings"], else: %{}

        if eng["activityFeedEnabled"] == false do
          json(conn, %{enabled: false, colonyId: id, items: []})
        else
          kv_mem = Kv.get("colony_members_kv", %{})
          kv_mem = if is_map(kv_mem), do: kv_mem, else: %{}
          member_hub = if is_map(kv_mem[id]), do: kv_mem[id], else: %{}

          uids =
            MapSet.new(Map.keys(member_hub))
            |> then(fn set ->
              if mem_hub["ownerId"], do: MapSet.put(set, to_string(mem_hub["ownerId"])), else: set
            end)
            |> Enum.to_list()

          member_ids = Enum.map(uids, fn uid -> %{id: uid, name: nil, avatar: nil} end)
          json(conn, build_activity_feed_items(conn, id, member_ids))
        end
      end
    end
  end

  defp build_activity_feed_items(_conn, id, member_ids) do
    total_members = max(length(member_ids), 1)

    items =
      member_ids
      |> Enum.take(60)
      |> Enum.flat_map(fn member ->
        uid = member.id

        if uid in [nil, "", "default-user"] do
          []
        else
          live_activity = LiveActivity.get(uid)

          if not is_map(live_activity) or live_activity["hiddenByPrivacy"] == true or
               live_activity["title"] in [nil, ""] do
            []
          else
            %{privacy: privacy, activityPrivacy: activity_privacy} =
              Settings.get_user_privacy_and_activity_settings(uid)

            explicit_colony = get_in(activity_privacy.colonyPrivacyMap, [id])

            allowed =
              cond do
                activity_privacy.shareMyActivity == false or privacy.showProfileActivity == false ->
                  false

                explicit_colony == false ->
                  false

                explicit_colony == true ->
                  true

                activity_privacy.shareServerScope == "none" ->
                  false

                activity_privacy.shareServerScope == "small" and total_members > 200 ->
                  false

                true ->
                  true
              end

            if allowed do
              db_profile = if member.name, do: nil, else: Users.get_db_user_profile(uid)

              [
                %{
                  "userId" => uid,
                  "userName" => member.name || (db_profile && db_profile.name) || "Anggota",
                  "userAvatar" => member.avatar || nil,
                  "appId" => live_activity["appId"] || nil,
                  "title" => to_string(live_activity["title"]),
                  "subtitle" => to_string(live_activity["subtitle"] || ""),
                  "icon" => to_string(live_activity["icon"] || "🎮"),
                  "type" => to_string(live_activity["type"] || "app"),
                  "startedAt" => live_activity["startedAt"] || nil
                }
              ]
            else
              []
            end
          end
        end
      end)
      |> Enum.sort_by(&to_string(&1["startedAt"] || ""), :desc)

    %{enabled: true, colonyId: id, items: items}
  end

  def widget_html(conn, params) do
    id = to_string(params["id"] || "")
    theme = if to_string(params["theme"] || "dark") == "light", do: "light", else: "dark"
    data = if id != "", do: build_widget_payload(id), else: nil

    cond do
      is_nil(data) ->
        conn
        |> put_resp_content_type("text/html")
        |> send_resp(
          404,
          ~s|<!doctype html><html><body style="font-family:system-ui;background:#09090b;color:#a1a1aa;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">Colony Not Found</body></html>|
        )

      data["disabled"] == true ->
        conn
        |> put_resp_content_type("text/html")
        |> send_resp(
          403,
          ~s|<!doctype html><html><body style="font-family:system-ui;background:#09090b;color:#a1a1aa;display:flex;align-items:center;justify-content:center;height:100vh;margin:0">Colony Widget Disabled</body></html>|
        )

      true ->
        bg = if theme == "light", do: "#ffffff", else: "#09090b"
        fg = if theme == "light", do: "#09090b", else: "#f4f4f5"

        channels_html =
          (data["channels"] || [])
          |> Enum.take(8)
          |> Enum.map(fn channel ->
            ~s|<li style="padding:6px 10px;border:1px solid rgba(128,128,128,0.2);border-radius:8px;margin-bottom:6px;font-size:12px;"># #{strip_html(to_string(channel["name"]))}</li>|
          end)
          |> Enum.join()

        invite = data["instant_invite"]

        safe_invite_href =
          if invite && Regex.match?(~r/^https?:\/\//i, to_string(invite)),
            do: invite |> to_string() |> String.replace(~r/[<>"']/, ""),
            else: ""

        join_html =
          if safe_invite_href != "" do
            ~s|<a href="#{safe_invite_href}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:8px 14px;border:1px solid rgba(128,128,128,0.4);border-radius:8px;color:#{fg};text-decoration:none;font-size:12px;font-weight:600;">Join Colony</a>|
          else
            ""
          end

        body = """
        <!doctype html><html><body style="font-family:system-ui;background:#{bg};color:#{fg};margin:0;padding:16px;"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;"><strong style="font-size:15px;">#{strip_html(to_string(data["name"]))}</strong><span style="font-size:11px;opacity:.75;">#{data["presence_count"]} members</span></div><ul style="list-style:none;padding:0;margin:0 0 12px 0;">#{channels_html}</ul>#{join_html}</body></html>
        """

        conn
        |> put_resp_content_type("text/html")
        |> send_resp(200, body)
    end
  end

  def build_widget_payload(id) do
    hub =
      case Db.query(
             """
             SELECT id, name, invite_code, custom_invite_vanity, engagement_settings
             FROM anticeil_community_hubs WHERE id = $1 LIMIT 1
             """,
             [id]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    hub =
      hub ||
        case Kv.get("colony_hubs_kv", []) do
          list when is_list(list) ->
            case Enum.find(list, &(is_map(&1) and &1["id"] == id)) do
              nil ->
                nil

              mem ->
                %{
                  "id" => mem["id"],
                  "name" => mem["name"],
                  "invite_code" => mem["inviteCode"] || nil,
                  "custom_invite_vanity" => mem["customInviteVanity"] || nil,
                  "engagement_settings" => mem["engagementSettings"] || %{}
                }
            end

          _ ->
            nil
        end

    if is_nil(hub) do
      nil
    else
      eng = parse_json(hub["engagement_settings"], %{})

      if not eng["widgetEnabled"] do
        %{"disabled" => true, "name" => hub["name"]}
      else
        {channels, member_ids} =
          case Db.query(
                 """
                 SELECT id, name, type, user_limit
                 FROM anticeil_community_channels
                 WHERE hub_id = $1 AND (is_private = false OR is_private IS NULL) AND (is_direct_message = false OR is_direct_message IS NULL)
                 ORDER BY created_at ASC LIMIT 25
                 """,
                 [id]
               ) do
            {:ok, channel_rows} ->
              member_ids =
                case Db.query(
                       "SELECT DISTINCT user_id FROM anticeil_community_members WHERE hub_id = $1",
                       [id]
                     ) do
                  {:ok, member_rows} ->
                    member_rows
                    |> Enum.map(&to_string(&1["user_id"] || ""))
                    |> Enum.reject(&(&1 == ""))

                  _ ->
                    []
                end

              {channel_rows, member_ids}

            _ ->
              kv_channels = Kv.get("colony_channels_kv", [])

              channels =
                if is_list(kv_channels) do
                  kv_channels
                  |> Enum.filter(fn c ->
                    is_map(c) and (c["hubId"] == id or c["colonyId"] == id) and not c["isPrivate"] and
                      not c["isDirectMessage"]
                  end)
                  |> Enum.take(25)
                else
                  []
                end

              kv_members = Kv.get("colony_members_kv", %{})

              member_hub =
                if is_map(kv_members) and is_map(kv_members[id]), do: kv_members[id], else: %{}

              {channels, Map.keys(member_hub)}
          end

        presence_map = Kv.get("user_presence_map_kv", %{})
        presence_map = if is_map(presence_map), do: presence_map, else: %{}

        online_members =
          Enum.filter(member_ids, fn uid ->
            status = get_in(presence_map, [uid, "status"])
            is_nil(status) or status not in ["offline", "invisible"]
          end)

        code = hub["custom_invite_vanity"] || hub["invite_code"] || nil

        %{
          "id" => hub["id"],
          "name" => hub["name"],
          "instant_invite" => if(code, do: "/invite/#{code}", else: nil),
          "presence_count" => length(online_members),
          "total_members" => length(member_ids),
          "channels" =>
            channels
            |> Enum.with_index()
            |> Enum.map(fn {channel, index} ->
              %{
                "id" => channel["id"],
                "name" => channel["name"],
                "type" => channel["type"] || "text",
                "position" => index
              }
            end)
        }
      end
    end
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback) when is_map(value), do: value
  defp parse_json(_, fallback), do: fallback

  defp strip_html(value), do: String.replace(value, ~r/[<>&"]/, "")
end
