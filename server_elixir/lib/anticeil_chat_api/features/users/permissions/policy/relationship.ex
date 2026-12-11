defmodule AnticeilChatApi.Features.Users.Permissions.Policy.Relationship do
  alias AnticeilChatApi.Core.Db
  alias AnticeilChatApi.Features.Users.Permissions.FriendsKv

  def evaluate_relationship(user_a, user_b, dm_channel_id \\ nil) do
    ids_a = [user_a]
    ids_b = [user_b]

    %{
      isBlocked: is_blocked,
      areFriends: are_friends,
      mutualFriendsCount: mutual_count,
      sharedColonyIds: shared_hub_ids,
      hasAcceptedDmConversation: dm_accepted
    } = evaluate_from_db(ids_a, ids_b, dm_channel_id)

    dm_accepted =
      dm_accepted or (dm_channel_id != nil and FriendsKv.kv_is_dm_accepted(dm_channel_id))

    %{
      isBlocked: is_blocked,
      areFriends: are_friends,
      mutualFriendsCount: mutual_count,
      sharedColonyIds: shared_hub_ids,
      hasAcceptedDmConversation: dm_accepted
    }
  end

  defp evaluate_from_db(ids_a, ids_b, dm_channel_id) do
    defaults = %{
      isBlocked: false,
      areFriends: false,
      mutualFriendsCount: 0,
      sharedColonyIds: [],
      hasAcceptedDmConversation: false
    }

    blocked =
      case Db.query(
             "SELECT 1 FROM anticeil_blocked_users WHERE (user_id = ANY($1) AND blocked_user_id = ANY($2)) OR (user_id = ANY($2) AND blocked_user_id = ANY($1)) LIMIT 1",
             [ids_a, ids_b]
           ) do
        {:ok, [_ | _]} -> true
        _ -> false
      end

    friend_rows =
      case Db.query(
             """
             SELECT 1 FROM anticeil_friends
             WHERE (user_id = ANY($1) AND friend_id = ANY($2))
                OR (user_id = ANY($2) AND friend_id = ANY($1))
             LIMIT 1
             """,
             [ids_a, ids_b]
           ) do
        {:ok, [_ | _]} -> true
        _ -> false
      end

    mutual_count =
      if friend_rows do
        0
      else
        case Db.query(
               """
               SELECT COUNT(DISTINCT a.fid)::int AS cnt FROM (
                 SELECT CASE WHEN user_id = ANY($1) THEN friend_id ELSE user_id END AS fid
                 FROM anticeil_friends WHERE user_id = ANY($1) OR friend_id = ANY($1)
               ) a
               INNER JOIN (
                 SELECT CASE WHEN user_id = ANY($2) THEN friend_id ELSE user_id END AS fid
                 FROM anticeil_friends WHERE user_id = ANY($2) OR friend_id = ANY($2)
               ) b ON a.fid = b.fid
               """,
               [ids_a, ids_b]
             ) do
          {:ok, [row | _]} -> to_int(row["cnt"])
          _ -> 0
        end
      end

    shared_hub_ids =
      case Db.query(
             """
             SELECT DISTINCT a.hub_id
             FROM anticeil_community_members a
             INNER JOIN anticeil_community_members b ON a.hub_id = b.hub_id
             WHERE a.user_id = ANY($1) AND b.user_id = ANY($2) AND a.hub_id != 'anticeil'
             """,
             [ids_a, ids_b]
           ) do
        {:ok, rows} -> rows |> Enum.map(& &1["hub_id"]) |> Enum.reject(&is_nil/1)
        _ -> []
      end

    dm_accepted =
      if dm_channel_id != nil do
        alt_underscore =
          dm_channel_id |> String.replace(~r/^dm-/, "dm_") |> String.replace("-", "_")

        alt_dash = dm_channel_id |> String.replace(~r/^dm_/, "dm-") |> String.replace("_", "-")

        candidates = Enum.uniq([dm_channel_id, alt_underscore, alt_dash])

        replied =
          case Db.query(
                 "SELECT 1 FROM anticeil_community_messages WHERE channel_id = ANY($1) AND sender_id = ANY($2) LIMIT 1",
                 [candidates, ids_b]
               ) do
            {:ok, [_ | _]} -> true
            _ -> false
          end

        replied or
          case Db.query(
                 "SELECT 1 FROM anticeil_community_channels WHERE id = ANY($1) AND is_direct_message = TRUE LIMIT 1",
                 [
                   candidates
                 ]
               ) do
            {:ok, [_ | _]} -> true
            _ -> false
          end
      else
        false
      end

    %{
      defaults
      | isBlocked: blocked,
        areFriends: friend_rows,
        mutualFriendsCount: mutual_count,
        sharedColonyIds: shared_hub_ids,
        hasAcceptedDmConversation: dm_accepted
    }
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
