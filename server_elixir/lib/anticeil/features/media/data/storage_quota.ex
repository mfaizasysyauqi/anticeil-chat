defmodule Anticeil.Features.Media.StorageQuota do
  @moduledoc """
  Kuota storage bersama per plan.

  - Antapps Storage: kuota + retensi mengikuti plan (Pollen/Nectar/Royal/Free).
    Berlaku untuk file yang disimpan: hasil Studio, arsip, dan file yang di-pin.
  - Media Chat: gratis untuk semua plan, hanya dibatasi ukuran per file dan
    retensi tetap (90 hari). Sengaja TIDAK dihitung ke kuota Antapps Storage.

  Sumber pemakaian: upload dan direktori run Anticeil Studio.
  """

  alias Anticeil.Core.Db
  alias Anticeil.Core.Time
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Studio.Handlers.Media

  @chat_media_retention_days 90

  def chat_media_retention_days, do: @chat_media_retention_days

  def chat_media_retention_days(_context), do: @chat_media_retention_days

  def chat_media_paused?(context) when is_map(context) do
    case context[:scope] || context["scope"] do
      "colony" ->
        tier = normalize_tier(context[:boostTier] || context["boostTier"])
        count = normalize_tier(context[:boostsCount] || context["boostsCount"])
        # Level 1 = minimal 2 boost (lihat Community.Boost.Schedule.compute_boost_tier/1).
        tier >= 1 or count >= 2

      "group_dm" ->
        creator_plan = context[:creatorPlanId] || context["creatorPlanId"]
        creator_plan not in [nil, "", "free"]

      "dm" ->
        plan = context[:planId] || context["planId"]
        plan not in [nil, "", "free"]

      _ ->
        false
    end
  end

  defp normalize_tier(tier) when is_integer(tier), do: max(tier, 0)
  defp normalize_tier(_tier), do: 0

  def limits(plan_id), do: Plans.get_storage_limits_for_plan(plan_id)

  def summary(user_id) do
    plan_id = Plans.get_effective_user_plan(user_id)
    limits = limits(plan_id)
    usage = usage_breakdown(user_id)

    %{
      "planId" => plan_id,
      "antapps" => %{
        "usedBytes" => usage.total,
        "quotaBytes" => limits.quotaBytes,
        "retentionDays" => limits.retentionDays,
        "uploadsBytes" => usage.uploads,
        "runsBytes" => usage.runs
      },
      "chatMedia" => %{
        "retentionDays" => @chat_media_retention_days,
        "maxFileBytes" => Plans.get_max_upload_bytes_for_plan(plan_id)
      }
    }
  end

  def check(user_id, incoming_bytes) do
    limits = limits(Plans.get_effective_user_plan(user_id))

    if usage_bytes(user_id) + max(incoming_bytes, 0) <= limits.quotaBytes do
      :ok
    else
      {:error, :quota_exceeded}
    end
  end

  def upload_size(%Plug.Upload{path: path}) do
    case File.stat(path) do
      {:ok, %{size: size}} -> size
      _ -> 0
    end
  end

  def upload_size(_upload), do: 0

  def usage_bytes(user_id), do: usage_breakdown(user_id).total

  def usage_breakdown(user_id) do
    uploads = dir_size(Path.join([Media.work_dir(), "uploads", to_string(user_id)]))

    runs =
      case Db.query(~s|SELECT id FROM studio_run WHERE user_id = $1|, [user_id]) do
        {:ok, rows} ->
          rows
          |> Enum.map(&dir_size(Path.join(Media.work_dir(), to_string(&1["id"]))))
          |> Enum.sum()

        _ ->
          0
      end

    %{uploads: uploads, runs: runs, total: uploads + runs}
  end

  def cleanup_expired do
    case Db.query(~s|SELECT DISTINCT user_id FROM studio_run|, []) do
      {:ok, rows} ->
        Enum.reduce(rows, 0, fn row, acc ->
          user_id = row["user_id"]

          if paused?(user_id) do
            acc
          else
            retention_days = limits(Plans.get_effective_user_plan(user_id)).retentionDays
            cutoff = DateTime.utc_now() |> DateTime.add(-retention_days * 86_400, :second)
            cleanup_uploads(user_id, cutoff)
            acc + cleanup_user(user_id, cutoff, plan_end_at(user_id))
          end
        end)

      _ ->
        0
    end
  end

  defp paused?(user_id) do
    Plans.get_effective_user_plan(user_id) != "free"
  end

  defp plan_end_at(user_id) do
    case Db.query(
           ~s|SELECT renews_at, canceled_at FROM anticeil_user_subscriptions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 1|,
           [user_id]
         ) do
      {:ok, [row | _]} ->
        case Time.parse_ms(row["renews_at"] || row["canceled_at"]) do
          0 -> nil
          ms -> DateTime.from_unix!(ms, :millisecond)
        end

      _ ->
        nil
    end
  end

  defp cleanup_uploads(user_id, cutoff) do
    dir = Path.join([Media.work_dir(), "uploads", to_string(user_id)])
    cutoff_ms = DateTime.to_unix(cutoff, :millisecond)

    case File.ls(dir) do
      {:ok, entries} ->
        entries
        |> Enum.map(&Path.join(dir, &1))
        |> Enum.each(fn path ->
          case File.stat(path, time: :posix) do
            {:ok, %{mtime: mtime}} when mtime * 1000 < cutoff_ms -> File.rm(path)
            _ -> :ok
          end
        end)

      _ ->
        :ok
    end
  end

  defp cleanup_user(user_id, cutoff, plan_end_at) do
    case Db.query(
           ~s|SELECT id FROM studio_run WHERE user_id = $1 AND GREATEST(created, COALESCE($2::timestamptz, created)) < $3|,
           [user_id, plan_end_at, cutoff]
         ) do
      {:ok, rows} ->
        Enum.each(rows, fn row ->
          File.rm_rf(Path.join(Media.work_dir(), to_string(row["id"])))
        end)

        length(rows)

      _ ->
        0
    end
  end

  defp dir_size(path) do
    case File.ls(path) do
      {:ok, entries} ->
        Enum.reduce(entries, 0, fn entry, acc ->
          full = Path.join(path, entry)

          case File.stat(full) do
            {:ok, %{type: :directory}} -> acc + dir_size(full)
            {:ok, %{size: size}} -> acc + size
            _ -> acc
          end
        end)

      _ ->
        0
    end
  end
end
