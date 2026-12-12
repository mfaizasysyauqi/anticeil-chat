defmodule AnticeilChatApi.Features.Community.Engine.Friends do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Community.Engine.Users

  def resolve_accepted_friend_ids(user_id) do
    if user_id in [nil, "", "default-user"] do
      []
    else
      equivalent_ids = Users.resolve_equivalent_user_ids(user_id)

      from_db =
        case Db.query(
               "SELECT friend_id FROM anticeil_friends WHERE user_id = ANY($1::varchar[]) AND status = $2",
               [equivalent_ids, "accepted"]
             ) do
          {:ok, rows} ->
            rows
            |> Enum.map(& &1["friend_id"])
            |> Enum.reject(&(&1 in [nil, ""] or &1 in equivalent_ids))

          _ ->
            []
        end

      kv_global = Kv.get("friends", [])
      kv_per_user = Kv.get("community_friends_#{user_id}", [])

      from_kv =
        (List.wrap(if is_list(kv_global), do: kv_global, else: []) ++
           List.wrap(if is_list(kv_per_user), do: kv_per_user, else: []))
        |> Enum.flat_map(fn friend ->
          friend_id = friend["friendId"] || friend["userId"] || friend["id"]
          owner = friend["ownerId"] || friend["userId"]

          if friend_id != nil and friend_id not in equivalent_ids and
               (owner in [nil, ""] or owner in equivalent_ids or friend["friendId"] == friend_id) do
            [to_string(friend_id)]
          else
            []
          end
        end)

      (from_db ++ from_kv) |> Enum.uniq()
    end
  end
end
