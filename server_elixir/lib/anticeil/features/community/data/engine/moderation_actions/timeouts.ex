defmodule Anticeil.Features.Community.Engine.ModerationActions.Timeouts do
  alias Anticeil.Features.Community.Engine.ModerationActions.Support
  alias Anticeil.Features.Community.Engine.Bootstrap
  alias Anticeil.Core.Db
  alias Anticeil.Core.Kv
  alias Anticeil.Core.Time
  alias Anticeil.Features.Community.Moderation.Permissions

  def get_timeouts(caller_id, hub_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members") do
      {:error, error} -> {:error, error.status, %{error: error.error, message: error.message}}
      {:ok, _} -> {:ok, list_active_timeouts(hub_id)}
    end
  end

  def timeout_member(caller_id, hub_id, user_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members",
           target_user_id: user_id,
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        duration =
          if body["durationSeconds"] == nil,
            do: 300,
            else: Support.to_int(body["durationSeconds"])

        timeout =
          set_timeout(hub_id, user_id, duration, to_string(body["reason"] || ""), caller_id)

        {:ok, %{success: true, hubId: hub_id, userId: user_id, timeout: timeout}}
    end
  end

  def remove_timeout(caller_id, hub_id, user_id) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "timeout_members",
           target_user_id: user_id,
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        set_timeout(hub_id, user_id, 0, "", caller_id)
        {:ok, %{success: true, hubId: hub_id, userId: user_id, timeout: nil}}
    end
  end

  def apply_system_timeout(hub_id, user_id, duration_seconds, reason) do
    Bootstrap.ensure_tables()
    seconds = duration_seconds |> Support.to_int() |> max(60)
    set_timeout(hub_id, user_id, seconds, to_string(reason), "automod")
  end

  defp list_active_timeouts(hub_id) do
    from_db =
      case Db.query(
             "SELECT user_id, communication_disabled_until, timeout_reason FROM anticeil_community_members WHERE hub_id = $1 AND communication_disabled_until > NOW()",
             [hub_id]
           ) do
        {:ok, rows} ->
          Enum.map(rows, fn r ->
            %{
              "hubId" => hub_id,
              "userId" => r["user_id"],
              "until" => Time.to_js_iso(r["communication_disabled_until"]),
              "reason" => r["timeout_reason"] || nil,
              "updatedAt" => Time.now_iso()
            }
          end)

        _ ->
          []
      end

    if from_db != [] do
      from_db
    else
      case Kv.get("colony_timeouts_kv_#{hub_id}", %{}) do
        %{} = map ->
          map
          |> Enum.filter(fn {_uid, rec} ->
            is_map(rec) and Time.parse_ms(rec["until"]) > System.system_time(:millisecond)
          end)
          |> Enum.map(fn {_uid, rec} -> rec end)

        _ ->
          []
      end
    end
  end

  defp set_timeout(hub_id, user_id, duration_seconds, reason, _moderator_id) do
    seconds = max(0, Support.to_int(duration_seconds))

    Db.query(
      """
      UPDATE anticeil_community_members
      SET communication_disabled_until = CASE WHEN $3 > 0 THEN NOW() + make_interval(secs => $3) ELSE NULL END,
          timeout_reason = $4
      WHERE hub_id = $1 AND user_id = $2
      """,
      [hub_id, user_id, seconds, reason]
    )

    record =
      if seconds > 0 do
        %{
          "hubId" => hub_id,
          "userId" => user_id,
          "until" => DateTime.utc_now() |> DateTime.add(seconds, :second) |> Time.to_js_iso(),
          "reason" => reason,
          "updatedAt" => Time.now_iso()
        }
      end

    Kv.set("colony_timeouts_kv_#{hub_id}", update_timeout_kv(hub_id, user_id, record))
    record
  end

  defp update_timeout_kv(hub_id, user_id, record) do
    existing =
      case Kv.get("colony_timeouts_kv_#{hub_id}", %{}) do
        %{} = map -> map
        _ -> %{}
      end

    if record do
      Map.put(existing, user_id, record)
    else
      Map.delete(existing, user_id)
    end
  end
end
