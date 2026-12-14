defmodule Anticeil.Features.Community.Engine.SocialPrefs do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.{Bootstrap, KvParity, Users}
  alias Anticeil.Features.Users.Permissions.FriendsKv

  @default_chat_prefs %{
    "archivedIds" => [],
    "favouriteIds" => [],
    "unreadIds" => [],
    "pinnedColonyIds" => [],
    "muted" => %{},
    "lists" => []
  }

  def default_chat_prefs, do: @default_chat_prefs

  def ignore_friend_request(caller_id, request_id) do
    Bootstrap.ensure_tables()
    my_ids = Users.resolve_equivalent_user_ids(caller_id)

    Db.query(
      "DELETE FROM anticeil_friend_requests WHERE id = $1 AND (receiver_id = ANY($2) OR sender_id = ANY($2))",
      [request_id, my_ids]
    )

    kv_reqs = Anticeil.Core.Kv.get("community_friend_requests_v1", [])
    kv_reqs = if is_list(kv_reqs), do: kv_reqs, else: []

    if Enum.any?(
         kv_reqs,
         &(is_map(&1) and &1["id"] == request_id and
             (&1["receiverId"] == caller_id or &1["senderId"] == caller_id))
       ) do
      Anticeil.Core.Kv.set(
        "community_friend_requests_v1",
        Enum.reject(kv_reqs, &(&1["id"] == request_id))
      )
    end

    {:ok, %{success: true, id: request_id}}
  end

  def delete_friend(caller_id, friend_id) do
    Bootstrap.ensure_tables()
    my_ids = Users.resolve_equivalent_user_ids(caller_id)
    friend_ids = Users.resolve_equivalent_user_ids(friend_id)

    Db.query(
      "DELETE FROM anticeil_friends WHERE (user_id = ANY($1) AND friend_id = ANY($2)) OR (user_id = ANY($2) AND friend_id = ANY($1))",
      [my_ids, friend_ids]
    )

    Db.query(
      "DELETE FROM anticeil_friend_requests WHERE (sender_id = ANY($1) AND receiver_id = ANY($2)) OR (sender_id = ANY($2) AND receiver_id = ANY($1))",
      [my_ids, friend_ids]
    )

    KvParity.remove_friend_pair_kv(my_ids, friend_ids)
    KvParity.remove_friend_pair_kv(my_ids, friend_ids)
    FriendsKv.kv_unmark_dm_accepted(FriendsKv.dm_channel_ids_for_pair(my_ids, friend_ids))

    Anticeil.Realtime.emit_global("COMMUNITY_FRIEND_REMOVED", %{
      "userId" => caller_id,
      "friendId" => friend_id,
      "userIds" => my_ids,
      "friendIds" => friend_ids
    })

    {:ok, %{success: true, friendId: friend_id}}
  end

  def get_pinned_friends(caller_id) do
    my_ids = Users.resolve_equivalent_user_ids(caller_id)

    my_ids
    |> Enum.flat_map(fn uid ->
      case Anticeil.Core.Kv.get("pinned_friends_#{uid}", []) do
        list when is_list(list) -> Enum.map(list, &to_string/1)
        _ -> []
      end
    end)
    |> Enum.uniq()
    |> Enum.take(3)
  end

  def toggle_pin_friend(caller_id, friend_id) do
    if friend_id in [nil, ""] do
      {:error, 400, %{message: "Invalid request"}}
    else
      key = "pinned_friends_#{caller_id}"
      current = Anticeil.Core.Kv.get(key, [])
      list = if is_list(current), do: Enum.map(current, &to_string/1), else: []
      fid = to_string(friend_id)

      if fid in list do
        next = Enum.reject(list, &(&1 == fid))
        Anticeil.Core.Kv.set(key, next)
        {:ok, %{success: true, pinned: false, pinnedIds: next}}
      else
        if length(list) >= 3 do
          {:error, 400, %{message: "Maksimal 3 teman yang dapat disematkan."}}
        else
          next = [fid | list]
          Anticeil.Core.Kv.set(key, next)
          {:ok, %{success: true, pinned: true, pinnedIds: next}}
        end
      end
    end
  end

  def normalize_chat_prefs(raw) do
    base = if is_map(raw), do: raw, else: %{}
    muted = if is_map(base["muted"]), do: base["muted"], else: %{}
    now = System.system_time(:millisecond)

    muted =
      muted
      |> Enum.reject(fn {_key, value} ->
        is_map(value) and is_number(value["until"]) and value["until"] > 0 and
          value["until"] <= now
      end)
      |> Map.new()

    %{
      "archivedIds" => string_list(base["archivedIds"]),
      "favouriteIds" => string_list(base["favouriteIds"]),
      "unreadIds" => string_list(base["unreadIds"]),
      "pinnedColonyIds" => string_list(base["pinnedColonyIds"]),
      "muted" => muted,
      "lists" => if(is_list(base["lists"]), do: base["lists"], else: [])
    }
  end

  def get_chat_prefs(caller_id) do
    my_ids = Users.resolve_equivalent_user_ids(caller_id)

    stored =
      Enum.find_value(my_ids, fn uid ->
        case Anticeil.Core.Kv.get("chat_prefs_#{uid}", nil) do
          %{} = raw -> raw
          _ -> nil
        end
      end)

    {:ok, normalize_chat_prefs(stored || @default_chat_prefs)}
  end

  def update_chat_prefs_action(caller_id, body) do
    target_id = body["targetId"]
    action = body["action"]
    duration = body["duration"]

    if target_id in [nil, ""] or action in [nil, ""] do
      {:error, 400, %{message: "Invalid request"}}
    else
      key = "chat_prefs_#{caller_id}"

      prefs =
        normalize_chat_prefs(Anticeil.Core.Kv.get(key, @default_chat_prefs))

      tid = to_string(target_id)

      toggle_in = fn list, add ->
        if add do
          if tid in list, do: list, else: [tid | list]
        else
          Enum.reject(list, &(&1 == tid))
        end
      end

      case action do
        "archive" ->
          apply_action(key, %{prefs | "archivedIds" => toggle_in.(prefs["archivedIds"], true)})

        "unarchive" ->
          apply_action(key, %{prefs | "archivedIds" => toggle_in.(prefs["archivedIds"], false)})

        "favourite" ->
          apply_action(key, %{prefs | "favouriteIds" => toggle_in.(prefs["favouriteIds"], true)})

        "unfavourite" ->
          apply_action(key, %{prefs | "favouriteIds" => toggle_in.(prefs["favouriteIds"], false)})

        "mark_unread" ->
          apply_action(key, %{prefs | "unreadIds" => toggle_in.(prefs["unreadIds"], true)})

        "mark_read" ->
          apply_action(key, %{prefs | "unreadIds" => toggle_in.(prefs["unreadIds"], false)})

        "pin_colony" ->
          apply_action(key, %{
            prefs
            | "pinnedColonyIds" => toggle_in.(prefs["pinnedColonyIds"], true)
          })

        "unpin_colony" ->
          apply_action(key, %{
            prefs
            | "pinnedColonyIds" => toggle_in.(prefs["pinnedColonyIds"], false)
          })

        "mute" ->
          dur = if duration in ["8h", "1w"], do: duration, else: "always"

          ms =
            case dur do
              "8h" -> 8 * 3600 * 1000
              "1w" -> 7 * 24 * 3600 * 1000
              _ -> nil
            end

          until_value = if ms, do: System.system_time(:millisecond) + ms, else: nil
          muted = Map.put(prefs["muted"], tid, %{"label" => dur, "until" => until_value})
          apply_action(key, Map.put(prefs, "muted", muted))

        "unmute" ->
          apply_action(key, Map.put(prefs, "muted", Map.delete(prefs["muted"], tid)))

        _ ->
          {:error, 400, %{message: "Unknown action"}}
      end
    end
  end

  defp apply_action(key, prefs) do
    Anticeil.Core.Kv.set(key, prefs)
    {:ok, %{success: true, prefs: prefs}}
  end

  def create_chat_list(caller_id, body) do
    name = body["name"]

    if name in [nil, ""] or String.trim(to_string(name)) == "" do
      {:error, 400, %{message: "List name is required"}}
    else
      key = "chat_prefs_#{caller_id}"
      prefs = normalize_chat_prefs(Anticeil.Core.Kv.get(key, @default_chat_prefs))

      new_list = %{
        "id" => "list_#{System.system_time(:millisecond)}_#{random_suffix()}",
        "name" => String.trim(to_string(name)),
        "itemIds" =>
          if(is_list(body["itemIds"]),
            do: body["itemIds"] |> Enum.map(&to_string/1) |> Enum.uniq(),
            else: []
          ),
        "createdAt" => Time.now_iso()
      }

      prefs = Map.put(prefs, "lists", prefs["lists"] ++ [new_list])
      Anticeil.Core.Kv.set(key, prefs)
      {:ok, %{success: true, list: new_list, prefs: prefs}}
    end
  end

  def update_chat_list(caller_id, list_id, body) do
    if list_id in [nil, ""] do
      {:error, 400, %{message: "Invalid request"}}
    else
      key = "chat_prefs_#{caller_id}"
      prefs = normalize_chat_prefs(Anticeil.Core.Kv.get(key, @default_chat_prefs))

      {found, next_lists} =
        Enum.reduce(prefs["lists"], {false, []}, fn list, {found, acc} ->
          if is_map(list) and list["id"] == list_id do
            next_ids =
              cond do
                is_list(body["itemIds"]) ->
                  body["itemIds"] |> Enum.map(&to_string/1) |> Enum.uniq()

                body["toggleItemId"] not in [nil, ""] ->
                  tid = to_string(body["toggleItemId"])

                  current =
                    if is_list(list["itemIds"]),
                      do: Enum.map(list["itemIds"], &to_string/1),
                      else: []

                  if tid in current,
                    do: Enum.reject(current, &(&1 == tid)),
                    else: current ++ [tid]

                true ->
                  if(is_list(list["itemIds"]), do: list["itemIds"], else: [])
              end

            name =
              if body["name"] not in [nil, ""] and String.trim(to_string(body["name"])) != "",
                do: String.trim(to_string(body["name"])),
                else: list["name"]

            {true, acc ++ [Map.merge(list, %{"name" => name, "itemIds" => next_ids})]}
          else
            {found, acc ++ [list]}
          end
        end)

      if not found do
        {:error, 404, %{message: "List not found"}}
      else
        prefs = Map.put(prefs, "lists", next_lists)
        Anticeil.Core.Kv.set(key, prefs)
        {:ok, %{success: true, prefs: prefs}}
      end
    end
  end

  def delete_chat_list(caller_id, list_id) do
    if list_id in [nil, ""] do
      {:error, 400, %{message: "Invalid request"}}
    else
      key = "chat_prefs_#{caller_id}"
      prefs = normalize_chat_prefs(Anticeil.Core.Kv.get(key, @default_chat_prefs))

      prefs =
        Map.put(
          prefs,
          "lists",
          Enum.reject(prefs["lists"], &(is_map(&1) and &1["id"] == list_id))
        )

      Anticeil.Core.Kv.set(key, prefs)
      {:ok, %{success: true, prefs: prefs}}
    end
  end

  def get_mutual_colonies(caller_id, target_user_id, viewer_id \\ nil) do
    Bootstrap.ensure_tables()
    current_user_id = viewer_id || caller_id

    if current_user_id in [nil, "", "default-user"] or target_user_id in [nil, ""] do
      {:ok, []}
    else
      case Db.query(
             """
             SELECT DISTINCT
                 h.id,
                 h.name,
                 h.initials,
                 h.icon_url AS "iconUrl",
                 h.icon_type AS "iconType",
                 (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) AS "membersCount"
             FROM anticeil_community_hubs h
             INNER JOIN anticeil_community_members m1 ON m1.hub_id = h.id AND m1.user_id = $1
             INNER JOIN anticeil_community_members m2 ON m2.hub_id = h.id AND m2.user_id = $2
             WHERE h.id != 'anticeil'
             ORDER BY h.name ASC
             """,
             [to_string(current_user_id), to_string(target_user_id)]
           ) do
        {:ok, rows} -> {:ok, rows}
        _ -> {:ok, []}
      end
    end
  end

  defp string_list(value) when is_list(value), do: Enum.map(value, &to_string/1)
  defp string_list(_), do: []

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
