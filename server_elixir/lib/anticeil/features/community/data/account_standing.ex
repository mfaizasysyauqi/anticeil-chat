defmodule Anticeil.Features.Community.Data.AccountStanding do
  @moduledoc "Ringkasan status akun (level, ban aktif, 2FA) untuk endpoint standing dan bootstrap."

  alias Anticeil.Core.{Db, Kv, Time}

  def for_user(user_id) do
    user_row =
      case Db.query(~s|SELECT id, status, created FROM "user" WHERE id = $1 LIMIT 1|, [
             user_id
           ]) do
        {:ok, [row | _]} ->
          row

        _ ->
          case Kv.get("user_profile_kv_#{user_id}", nil) do
            %{"accountStatus" => status} -> %{"id" => user_id, "status" => status}
            _ -> nil
          end
      end

    active_bans =
      case Db.query(
             """
             SELECT b.id, b.hub_id, b.reason, b.created_at, h.name AS colony_name
             FROM anticeil_community_bans b
             LEFT JOIN anticeil_community_hubs h ON h.id = b.hub_id
             WHERE b.user_id = $1
             ORDER BY b.created_at DESC
             LIMIT 20
             """,
             [user_id]
           ) do
        {:ok, rows} -> rows
        _ -> bans_from_kv(user_id)
      end

    tfa_status = Kv.get("user_2fa_status_#{user_id}", %{"isEnabled" => false})

    status_str =
      ((user_row && user_row["status"]) || "ACTIVE") |> to_string() |> String.downcase()

    level =
      cond do
        status_str in ["suspended", "disabled", "inactive"] -> "suspended"
        length(active_bans) >= 3 -> "at_risk"
        length(active_bans) == 2 -> "very_limited"
        length(active_bans) == 1 -> "limited"
        true -> "all_good"
      end

    %{
      level: level,
      accountStatus: status_str,
      twoFactorEnabled: is_map(tfa_status) and tfa_status["isEnabled"] == true,
      activeBanCount: length(active_bans),
      incidents:
        Enum.map(active_bans, fn ban ->
          %{
            id: ban["id"],
            colonyId: ban["hub_id"],
            colonyName: ban["colony_name"] || ban["hub_id"],
            reason: ban["reason"] || "Moderasi komunitas",
            createdAt: Time.to_js_iso(ban["created_at"])
          }
        end),
      checkedAt: Time.now_iso()
    }
  end

  defp bans_from_kv(user_id) do
    bans_map = Kv.get("colony_bans_kv", %{})
    hubs = Kv.get("colony_hubs_kv", [])
    bans_map = if is_map(bans_map), do: bans_map, else: %{}
    hubs = if is_list(hubs), do: hubs, else: []

    Enum.flat_map(bans_map, fn {hub_id, ban_list} ->
      ban_list
      |> List.wrap()
      |> Enum.filter(&(is_map(&1) and &1["userId"] == user_id))
      |> Enum.map(fn ban ->
        hub_name =
          case Enum.find(hubs, &(is_map(&1) and &1["id"] == hub_id)) do
            nil -> hub_id
            hub -> hub["name"] || hub_id
          end

        %{
          "id" => ban["id"],
          "hub_id" => hub_id,
          "colony_name" => hub_name,
          "reason" => ban["reason"],
          "created_at" => ban["createdAt"]
        }
      end)
    end)
  end
end
