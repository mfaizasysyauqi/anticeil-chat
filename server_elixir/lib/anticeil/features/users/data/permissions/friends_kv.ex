defmodule Anticeil.Features.Users.Permissions.FriendsKv do
  alias Anticeil.Core.Kv

  @kv_dm_accepted_key "community_dm_accepted_channels_v1"

  def kv_get_friends(user_id) do
    case Kv.get("community_friends_#{user_id}", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def kv_is_dm_accepted(channel_id) do
    case Kv.get(@kv_dm_accepted_key, %{}) do
      %{} = map -> map[channel_id] == true
      _ -> false
    end
  end

  def kv_get_message_requests do
    case Kv.get("community_message_requests_v1", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def kv_save_message_requests(items), do: Kv.set("community_message_requests_v1", items)

  def kv_get_friend_requests do
    case Kv.get("community_friend_requests_v1", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def kv_save_friend_requests(items), do: Kv.set("community_friend_requests_v1", items)

  def kv_add_friend_pair(user_a, user_b) do
    list_a = kv_get_friends(user_a["id"])

    next_a =
      [Map.put(user_b, "status", "accepted") | Enum.reject(list_a, &(&1["id"] == user_b["id"]))]

    Kv.set("community_friends_#{user_a["id"]}", next_a)

    list_b = kv_get_friends(user_b["id"])

    next_b =
      [Map.put(user_a, "status", "accepted") | Enum.reject(list_b, &(&1["id"] == user_a["id"]))]

    Kv.set("community_friends_#{user_b["id"]}", next_b)
  end

  def kv_mark_dm_accepted(channel_id) do
    map =
      case Kv.get(@kv_dm_accepted_key, %{}) do
        %{} = map -> map
        _ -> %{}
      end

    Kv.set(@kv_dm_accepted_key, Map.put(map, channel_id, true))
  end

  def kv_unmark_dm_accepted(channel_ids) do
    map =
      case Kv.get(@kv_dm_accepted_key, %{}) do
        %{} = map -> map
        _ -> %{}
      end

    next =
      channel_ids
      |> List.wrap()
      |> Enum.reduce(map, fn channel_id, acc -> Map.delete(acc, channel_id) end)

    Kv.set(@kv_dm_accepted_key, next)
  end

  def dm_channel_ids_for_pair(user_ids_a, user_ids_b) do
    pairs =
      for a <- List.wrap(user_ids_a), b <- List.wrap(user_ids_b), a != b do
        sorted = Enum.sort([to_string(a), to_string(b)])

        [
          "dm-#{Enum.at(sorted, 0)}-#{Enum.at(sorted, 1)}",
          "dm-#{a}-#{b}",
          "dm-#{b}-#{a}"
        ]
      end
      |> List.flatten()

    singles = Enum.map(List.wrap(user_ids_b), &"dm-#{&1}")
    Enum.uniq(pairs ++ singles)
  end

  def extract_dm_peer_id(channel_id, sender_id \\ nil) do
    channel_id = to_string(channel_id || "")
    sender_id = sender_id && to_string(sender_id)

    if not (String.starts_with?(channel_id, "dm-") or String.starts_with?(channel_id, "dm_")) do
      nil
    else
      separator = if String.starts_with?(channel_id, "dm_"), do: "_", else: "-"
      rest = String.slice(channel_id, 3..-1//1)

      cond do
        rest in [nil, ""] or rest == sender_id ->
          nil

        sender_id != nil and String.starts_with?(rest, "#{sender_id}#{separator}") ->
          String.slice(rest, (String.length(sender_id) + 1)..-1//1)

        sender_id != nil and String.ends_with?(rest, "#{separator}#{sender_id}") ->
          String.slice(rest, 0, String.length(rest) - String.length(sender_id) - 1)

        true ->
          rest
      end
    end
  end
end
