defmodule Anticeil.Features.Community.Engine.KvParity do
  alias Anticeil.Core.Kv
  alias Anticeil.Features.Community.Runtime.State

  @hydrated_key {__MODULE__, :core_hydrated}
  @messages_store "messages"
  @max_messages_per_channel 200

  def hydrate_community_memory_from_kv do
    if :persistent_term.get(@hydrated_key, false) do
      :ok
    else
      :persistent_term.put(@hydrated_key, true)

      hubs = Kv.get("colony_hubs_kv", [])
      channels = Kv.get("colony_channels_kv", [])
      messages = Kv.get("colony_messages_kv", %{})
      roles = Kv.get("colony_roles_kv", %{})
      invites = Kv.get("colony_invites_kv", %{})
      bans = Kv.get("colony_bans_kv", %{})
      members = Kv.get("colony_members_kv", %{})
      sounds = Kv.get("colony_sounds_kv", %{})
      stickers = Kv.get("colony_stickers_kv", %{})
      reads = Kv.get("colony_channel_reads_kv", %{})

      if is_list(hubs) and hubs != [] and State.get(:memory_hubs) == [] do
        State.put(:memory_hubs, hubs)
      end

      if is_list(channels) and channels != [] and State.get(:memory_channels) == [] do
        State.put(:memory_channels, channels)
      end

      merge_map(:memory_messages, messages)
      merge_map(:memory_roles, roles)
      merge_map(:memory_invites, invites)
      merge_map(:memory_bans, bans)
      merge_map(:memory_hub_members, members)
      merge_map(:memory_sounds, sounds)
      merge_map(:memory_stickers, stickers)
      merge_map(:memory_channel_reads, reads)

      :ok
    end
  end

  def persist_core_store_kv(name, data) do
    Kv.set("colony_#{name}_kv", bounded_snapshot(name, data))
  end

  defp bounded_snapshot(@messages_store, data) when is_map(data) do
    Map.new(data, fn {channel_id, messages} ->
      {channel_id,
       if(is_list(messages), do: Enum.take(messages, -@max_messages_per_channel), else: messages)}
    end)
  end

  defp bounded_snapshot(_name, data), do: data

  def list_threads_kv(channel_id, search \\ nil) do
    list = Kv.get("colony_threads_#{channel_id}", [])
    items = if is_list(list), do: list, else: []

    if search in [nil, ""] do
      items
    else
      query = String.downcase(to_string(search))

      Enum.filter(items, fn thread ->
        String.contains?(
          String.downcase(to_string(thread["name"] || thread["title"] || "")),
          query
        )
      end)
    end
  end

  def create_thread_kv(channel_id, thread, initial_message \\ nil) do
    key = "colony_threads_#{channel_id}"
    list = Kv.get(key, [])
    list = if is_list(list), do: list, else: []

    Kv.set(key, [thread | Enum.reject(list, &(&1["id"] == thread["id"]))])

    if initial_message not in [nil, ""] do
      append_thread_message_kv(thread["id"], %{
        "id" => "msg_#{System.system_time(:millisecond)}_init",
        "channelId" => thread["id"],
        "senderId" => thread["creatorId"] || "user",
        "senderName" => thread["creatorName"] || "Anggota",
        "senderAvatar" => thread["creatorAvatar"] || nil,
        "content" => initial_message,
        "createdAt" => thread["createdAt"] || Anticeil.Core.Time.now_iso()
      })
    end

    :ok
  end

  def list_thread_messages_kv(thread_id) do
    case Kv.get("colony_thread_msgs_#{thread_id}", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def append_thread_message_kv(thread_id, msg, channel_id \\ nil) do
    message_key = "colony_thread_msgs_#{thread_id}"
    list = Kv.get(message_key, [])
    list = if is_list(list), do: list, else: []
    Kv.set(message_key, list ++ [msg])

    if channel_id not in [nil, ""] do
      thread_key = "colony_threads_#{channel_id}"
      threads = Kv.get(thread_key, [])

      if is_list(threads) do
        Kv.set(
          thread_key,
          Enum.map(threads, fn thread ->
            if is_map(thread) and thread["id"] == thread_id do
              thread
              |> Map.put("messageCount", to_count(thread["messageCount"]) + 1)
              |> Map.put("lastMessageAt", msg["createdAt"] || msg[:createdAt])
            else
              thread
            end
          end)
        )
      end
    end

    :ok
  end

  def get_template_kv(code) do
    case Kv.get("colony_templates_kv", %{}) do
      %{} = map -> map[code]
      _ -> nil
    end
  end

  def upsert_template_kv(template) do
    map =
      case Kv.get("colony_templates_kv", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    Kv.set("colony_templates_kv", Map.put(map, template["code"] || template[:code], template))
  end

  def delete_template_kv(hub_id) do
    map =
      case Kv.get("colony_templates_kv", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    next =
      map
      |> Enum.reject(fn {_code, tpl} ->
        (is_map(tpl) && (tpl["hubId"] || tpl[:hubId])) == hub_id
      end)
      |> Map.new()

    Kv.set("colony_templates_kv", next)
  end

  def list_join_requests_kv(hub_id) do
    case Map.get(join_requests_map(), hub_id) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def upsert_join_request_kv(hub_id, request) do
    map = join_requests_map()
    list = map[hub_id] || []
    next = [request | Enum.reject(list, &(&1["id"] == request["id"]))]
    Kv.set("colony_join_requests_kv", Map.put(map, hub_id, next))
  end

  defp join_requests_map do
    case Kv.get("colony_join_requests_kv", nil) do
      %{} = map ->
        map

      _ ->
        case Kv.get("colony_applications_kv", %{}) do
          %{} = map -> map
          _ -> %{}
        end
    end
  end

  defp to_count(value) when is_integer(value), do: value
  defp to_count(value) when is_float(value), do: trunc(value)

  defp to_count(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_count(_), do: 0

  def build_offline_colony_members(hub_id) do
    kv_members = Kv.get("colony_members_kv", %{})
    members = if is_map(kv_members), do: kv_members[hub_id] || %{}, else: %{}

    Enum.map(members, fn {uid, role} ->
      profile = Kv.get("user_profile_kv_#{uid}", %{})
      profile = if is_map(profile), do: profile, else: %{}

      %{
        "id" => uid,
        "name" => profile["displayName"] || profile["name"] || uid,
        "role" => role,
        "roleLabel" => nil,
        "avatar" => profile["avatarUrl"],
        "email" => profile["email"] || "",
        "status" => "offline"
      }
    end)
  end

  def list_offline_users(_prefix \\ "", limit \\ 200) do
    Kv.entries()
    |> Enum.filter(fn {key, _} -> String.starts_with?(key, "user_profile_kv_") end)
    |> Enum.take(limit)
    |> Enum.map(fn {key, profile} ->
      uid = String.replace_prefix(key, "user_profile_kv_", "")
      profile = if is_map(profile), do: profile, else: %{}

      %{
        "id" => uid,
        "name" => profile["displayName"] || profile["name"] || uid,
        "email" => profile["email"] || "",
        "avatar" => profile["avatarUrl"] || nil,
        "role" => "member",
        "roleLabel" => "Anggota Platform",
        "platformRole" => nil,
        "projectRole" => nil,
        "isBooster" => false,
        "subscriptionPlan" => "free",
        "status" => "offline"
      }
    end)
  end

  def get_blocked_users_kv(user_id) do
    case Kv.get("community_blocked_#{user_id}", []) do
      list when is_list(list) -> Enum.map(list, &to_string/1)
      _ -> []
    end
  end

  def set_blocked_user_kv(user_id, target_id, blocked) do
    current = get_blocked_users_kv(user_id)

    next =
      if blocked,
        do: Enum.uniq([to_string(target_id) | current]),
        else: Enum.reject(current, &(&1 == to_string(target_id)))

    Kv.set("community_blocked_#{user_id}", next)
  end

  def list_server_invites_kv(user_id) do
    case Kv.get("server_invites_#{user_id}", []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def add_server_invite_kv(invite) do
    recipient = invite["recipientId"] || invite[:recipientId]
    key = "server_invites_#{recipient}"
    existing = list_server_invites_kv(recipient)
    Kv.set(key, [invite | Enum.reject(existing, &(&1["id"] == invite["id"]))])
  end

  def build_offline_user_record(user_id) do
    profile =
      case Kv.get("user_profile_kv_#{user_id}", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    %{
      "id" => user_id,
      "name" => profile["displayName"] || profile["name"] || user_id,
      "username" => profile["username"],
      "avatar" => profile["avatarUrl"],
      "email" => profile["email"]
    }
  end

  def remove_friend_pair_kv(ids_a, ids_b) do
    Enum.each(ids_a ++ ids_b, fn uid ->
      list = Kv.get("community_friends_#{uid}", [])

      if is_list(list) do
        target_ids = if uid in ids_a, do: ids_b, else: ids_a

        next =
          Enum.reject(list, fn friend ->
            is_map(friend) and to_string(friend["id"] || "") in Enum.map(target_ids, &to_string/1)
          end)

        Kv.set("community_friends_#{uid}", next)
      end
    end)

    :ok
  end

  def list_collection_kv(name) do
    case Kv.get(name, []) do
      list when is_list(list) -> list
      _ -> []
    end
  end

  def upsert_collection_kv(name, item) do
    list = list_collection_kv(name)
    id = item["id"] || item[:id]
    Kv.set(name, [item | Enum.reject(list, &((&1["id"] || &1[:id]) == id))])
  end

  def delete_collection_kv(name, id) do
    next =
      list_collection_kv(name)
      |> Enum.reject(fn item -> is_map(item) and (item["id"] || item[:id]) == id end)

    Kv.set(name, next)
  end

  defp merge_map(key, value) do
    if is_map(value) do
      State.update(key, fn existing ->
        Map.merge(if(is_map(existing), do: existing, else: %{}), value)
      end)
    end
  end
end
