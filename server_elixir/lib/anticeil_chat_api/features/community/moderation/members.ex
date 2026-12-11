defmodule AnticeilChatApi.Features.Community.Moderation.Members do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

  def is_user_banned_from_hub(hub_id, user_id) do
    if hub_id in [nil, ""] or user_id in [nil, "", "default-user"] do
      %{banned: false}
    else
      db_ban =
        case Db.query(
               "SELECT reason FROM anticeil_community_bans WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
               [
                 hub_id,
                 user_id
               ]
             ) do
          {:ok, [row | _]} -> %{banned: true, reason: row["reason"] || "Diblokir dari colony."}
          _ -> nil
        end

      db_ban ||
        kv_ban(hub_id, user_id) ||
        %{banned: false}
    end
  end

  defp kv_ban(hub_id, user_id) do
    case Kv.get("colony_bans_kv", %{}) do
      %{} = bans_map ->
        (bans_map[hub_id] || [])
        |> List.wrap()
        |> Enum.find(fn ban -> is_map(ban) and ban["userId"] == user_id end)
        |> case do
          nil -> nil
          ban -> %{banned: true, reason: ban["reason"] || "Diblokir dari colony."}
        end

      _ ->
        nil
    end
  end

  def get_active_member_timeout(hub_id, user_id) do
    if hub_id in [nil, "", "anticeil"] or user_id in [nil, "", "default-user"] do
      nil
    else
      db_timeout =
        case Db.query(
               "SELECT communication_disabled_until, timeout_reason FROM anticeil_community_members WHERE hub_id = $1 AND user_id = $2 LIMIT 1",
               [hub_id, user_id]
             ) do
          {:ok, [row | _]} ->
            until_ms = Time.parse_ms(row["communication_disabled_until"])

            if until_ms > System.system_time(:millisecond) do
              %{
                hubId: hub_id,
                userId: user_id,
                until: Time.to_js_iso(DateTime.from_unix!(until_ms, :millisecond)),
                reason: row["timeout_reason"] || nil,
                updatedAt: Time.now_iso()
              }
            end

          _ ->
            nil
        end

      db_timeout || kv_timeout(hub_id, user_id)
    end
  end

  defp kv_timeout(hub_id, user_id) do
    key = "colony_timeouts_kv_#{hub_id}"

    case Kv.get(key, %{}) do
      %{} = map ->
        case map[user_id] do
          %{} = rec ->
            until_ms = Time.parse_ms(rec["until"])

            cond do
              until_ms > System.system_time(:millisecond) ->
                rec

              until_ms > 0 ->
                Kv.set(key, Map.delete(map, user_id))
                nil

              true ->
                nil
            end

          _ ->
            nil
        end

      _ ->
        nil
    end
  end
end
