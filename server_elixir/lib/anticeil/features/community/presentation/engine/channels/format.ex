defmodule Anticeil.Features.Community.Engine.Channels.Format do
  def format_channel_row(r, resolved_type_override \\ nil) when is_map(r) do
    name = get(r, :name, "") || ""
    id = get(r, :id, "") || ""

    raw_type = get(r, :type, nil)

    resolved_type =
      resolved_type_override ||
        if raw_type not in [nil, "text"] do
          raw_type
        else
          lower = String.downcase("#{name} #{id}")

          cond do
            String.contains?(lower, "voice") -> "voice"
            String.contains?(lower, "forum") or String.contains?(lower, "diskusi") -> "forum"
            String.contains?(lower, "kanban") -> "kanban"
            true -> raw_type || "text"
          end
        end

    overwrites =
      case get(r, :permission_overwrites, get(r, :permissionOverwrites, nil)) do
        raw when is_binary(raw) ->
          case Jason.decode(raw) do
            {:ok, parsed} -> parsed
            _ -> []
          end

        raw when is_list(raw) ->
          raw

        _ ->
          []
      end

    avatar_val = get(r, :avatar_url, get(r, :avatar, get(r, :iconUrl, nil)))

    user_limit = get(r, :user_limit, get(r, :userLimit, nil))
    bitrate = get(r, :bitrate, nil)

    dm_user_ids =
      Anticeil.Features.Community.Engine.DmMembers.parse(
        get(r, :dm_user_ids, get(r, :dmUserIds, nil))
      )

    channel =
      %{
        "id" => id,
        "name" => name,
        "description" => get(r, :description, "") || "",
        "category" => get(r, :category, "CHANNELS") || "CHANNELS",
        "hubId" => get(r, :hub_id, get(r, :hubId, "anticeil")),
        "colonyId" => get(r, :hub_id, get(r, :colonyId, "anticeil")),
        "categoryId" => get(r, :category_id, get(r, :categoryId, nil)),
        "categoryName" => get(r, :category_name, get(r, :categoryName, nil)),
        "type" => resolved_type,
        "isPrivate" => to_bool(get(r, :is_private, get(r, :isPrivate, false))),
        "isDirectMessage" => to_bool(get(r, :is_direct_message, get(r, :isDirectMessage, false))),
        "dmUserId" => get(r, :dm_user_id, get(r, :dmUserId, nil)),
        "slowmode" => to_int(get(r, :slowmode, 0)),
        "contentVisibility" =>
          get(r, :content_visibility, get(r, :contentVisibility, "default")) || "default",
        "isAnnouncement" =>
          to_bool(get(r, :is_announcement, get(r, :isAnnouncement, false))) or
            resolved_type == "announcement",
        "defaultAutoArchiveDuration" =>
          to_int(
            get(r, :default_auto_archive_duration, get(r, :defaultAutoArchiveDuration, 1440)),
            1440
          ),
        "permissionOverwrites" => if(is_list(overwrites), do: overwrites, else: [])
      }
      |> then(fn map ->
        if avatar_val,
          do: map |> Map.put("avatar", avatar_val) |> Map.put("iconUrl", avatar_val),
          else: map
      end)
      |> then(fn map ->
        if dm_user_ids == [], do: map, else: Map.put(map, "dmUserIds", dm_user_ids)
      end)
      |> then(fn map ->
        if user_limit != nil, do: Map.put(map, "userLimit", to_int(user_limit)), else: map
      end)
      |> then(fn map ->
        if bitrate != nil, do: Map.put(map, "bitrate", to_int(bitrate)), else: map
      end)

    channel
  end

  defp get(map, key, default) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> default
    end
  end

  defp to_bool(value), do: value in [true, 1, "1", "true", "t"]

  defp to_int(value, default \\ 0)

  defp to_int(nil, default), do: default
  defp to_int(value, _default) when is_integer(value), do: value
  defp to_int(value, _default) when is_float(value), do: trunc(value)

  defp to_int(value, default) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> default
    end
  end

  defp to_int(_, default), do: default

  def resolve_type(r) do
    raw_type = r["type"]

    if raw_type not in [nil, "text"] do
      raw_type
    else
      lower = String.downcase("#{r["name"] || ""} #{r["id"] || ""}")

      cond do
        String.contains?(lower, "voice") -> "voice"
        String.contains?(lower, "forum") or String.contains?(lower, "diskusi") -> "forum"
        String.contains?(lower, "kanban") -> "kanban"
        true -> raw_type || "text"
      end
    end
  end
end
