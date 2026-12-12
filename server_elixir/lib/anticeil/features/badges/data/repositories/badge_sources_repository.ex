defmodule Anticeil.Features.Badges.Data.Repositories.BadgeSourcesRepository do
  @behaviour Anticeil.Features.Badges.Domain.Repositories.BadgeRepository

  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Badges.Utils
  alias Anticeil.Features.Billing.{Plans, Tables}

  @impl true
  def fetch_user_account_meta(user_id) do
    sql_with_username = """
    SELECT u.created, u."platformRole", ui.email, ui.username, ui.verified
    FROM "user" u
    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
    WHERE u.id = $1 OR ui.id = $1
    ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
    LIMIT 1
    """

    sql_without_username = """
    SELECT u.created, u."platformRole", ui.email, ui.verified
    FROM "user" u
    LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
    WHERE u.id = $1 OR ui.id = $1
    ORDER BY CASE WHEN u.id = $1 THEN 0 ELSE 1 END
    LIMIT 1
    """

    case Db.query(sql_with_username, [user_id]) do
      {:ok, [row | _]} ->
        account_meta_from_row(row)

      {:error, error} ->
        if undefined_column?(error) do
          case Db.query(sql_without_username, [user_id]) do
            {:ok, [row | _]} -> account_meta_from_row(row)
            _ -> account_meta_fallback(user_id)
          end
        else
          account_meta_fallback(user_id)
        end

      _ ->
        account_meta_fallback(user_id)
    end
  end

  defp account_meta_from_row(row) do
    username = row["username"]

    %{
      createdAt: Time.to_js_iso(row["created"]),
      username:
        if(is_binary(username) and String.trim(username) != "",
          do: String.trim(username),
          else: nil
        ),
      email: row["email"] || nil,
      platformRole: row["platformRole"] || nil,
      verified: row["verified"] == true
    }
  end

  defp account_meta_fallback(user_id) do
    case Db.query("SELECT created_at FROM anticeil_user_profiles WHERE user_id = $1 LIMIT 1", [
           user_id
         ]) do
      {:ok, [%{"created_at" => created_at} | _]} when not is_nil(created_at) ->
        %{
          createdAt: Time.to_js_iso(created_at),
          username: nil,
          email: nil,
          platformRole: nil,
          verified: false
        }

      _ ->
        %{createdAt: nil, username: nil, email: nil, platformRole: nil, verified: false}
    end
  end

  @impl true
  def fetch_subscription_summary(user_id) do
    Tables.ensure_billing_tables()

    sub_row =
      case Db.query(
             "SELECT plan_id, status, billing_cycle, renews_at, created_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
             [user_id]
           ) do
        {:ok, [row | _]} -> row
        _ -> Kv.get("user_subscription_#{user_id}", nil)
      end

    {_settled_months, earliest_from_tx} =
      case Db.query(
             """
             SELECT plan_id, description, created_at
             FROM anticeil_billing_transactions
             WHERE user_id = $1 AND status = 'settlement'
             ORDER BY created_at ASC
             """,
             [user_id]
           ) do
        {:ok, rows} ->
          Enum.reduce(rows, {0, nil}, fn tx, {months, earliest} ->
            pid = String.downcase(to_string(tx["plan_id"] || ""))

            if String.contains?(pid, "nectar") or String.contains?(pid, "pollen") or
                 String.contains?(pid, "royal") do
              is_year =
                String.contains?(pid, "1y") or
                  String.contains?(String.downcase(to_string(tx["description"] || "")), "tahun")

              next_earliest = earliest || Time.to_js_iso(tx["created_at"])
              {months + if(is_year, do: 12, else: 1), next_earliest}
            else
              {months, earliest}
            end
          end)

        _ ->
          {0, nil}
      end

    sub_row = if is_map(sub_row), do: sub_row, else: %{}
    status = String.downcase(to_string(sub_row["status"] || ""))
    renews_at = sub_row["renews_at"] || sub_row["renewsAt"]
    renew_ms = Time.parse_ms(renews_at)
    plan_meta = Plans.get_subscription_plan_meta(sub_row["plan_id"] || sub_row["planId"])

    entitled =
      plan_meta.planId != "free" and
        (status == "active" or
           (status == "canceled" and renew_ms > System.system_time(:millisecond)))

    earliest =
      earliest_from_tx ||
        if(entitled, do: Time.to_js_iso(sub_row["created_at"] || sub_row["createdAt"]), else: nil)

    elapsed_months = if earliest, do: Utils.diff_months_and_parts(earliest).totalMonths, else: 0
    months = if entitled, do: elapsed_months, else: 0

    %{
      isEntitled: entitled,
      planId: if(entitled, do: plan_meta.planId, else: "free"),
      months: months,
      firstSubscribedAt: earliest
    }
  end

  @impl true
  def fetch_boost_summary(user_id) do
    rows =
      case Db.query(
             """
             SELECT boost_count, started_at, expires_at, expired_at, status
             FROM anticeil_community_boosters
             WHERE user_id = $1
             ORDER BY started_at ASC
             """,
             [user_id]
           ) do
        {:ok, rows} -> rows
        _ -> []
      end

    now_ms = System.system_time(:millisecond)

    %{activeCount: active_count, totalBoostDays: total_days, earliestAt: earliest} =
      Enum.reduce(rows, %{activeCount: 0, totalBoostDays: 0.0, earliestAt: nil}, fn row, acc ->
        start_ms = Time.parse_ms(row["started_at"])
        start_ms = if start_ms == 0, do: now_ms, else: start_ms

        earliest =
          acc.earliestAt ||
            if(row["started_at"], do: Time.to_js_iso(row["started_at"]), else: nil)

        is_active =
          to_string(row["status"] || "active") == "active" and
            (row["expires_at"] == nil or Time.parse_ms(row["expires_at"]) > now_ms)

        count = max(1, Utils.to_number(row["boost_count"]) |> round())
        active_count = if is_active, do: acc.activeCount + count, else: acc.activeCount

        end_ms =
          cond do
            is_active -> now_ms
            row["expired_at"] -> Time.parse_ms(row["expired_at"])
            row["expires_at"] -> min(now_ms, Time.parse_ms(row["expires_at"]))
            true -> now_ms
          end

        elapsed_days = max(0, (end_ms - start_ms) / (1000 * 60 * 60 * 24))

        %{
          activeCount: active_count,
          totalBoostDays: acc.totalBoostDays + elapsed_days,
          earliestAt: earliest
        }
      end)

    computed_months = trunc(:math.floor(total_days / 30))
    effective_months = if active_count > 0, do: max(1, computed_months), else: computed_months

    %{activeCount: active_count, months: effective_months, firstBoostAt: earliest}
  end

  @impl true
  def fetch_gifts_summary(user_id) do
    case Db.query(
           "SELECT created_at FROM anticeil_gifts WHERE sender_user_id = $1 ORDER BY created_at ASC",
           [user_id]
         ) do
      {:ok, rows} ->
        first = List.first(rows)
        %{sentCount: length(rows), firstGiftAt: first && Time.to_js_iso(first["created_at"])}

      _ ->
        %{sentCount: 0, firstGiftAt: nil}
    end
  end

  defp undefined_column?(error) do
    String.contains?(inspect(error), "42703") or
      String.contains?(inspect(error), "undefined_column")
  end
end
