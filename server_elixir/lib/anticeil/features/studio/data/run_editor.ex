defmodule Anticeil.Features.Studio.RunEditor do
  @moduledoc "Operasi edit run: patch params step, reset step turunan, dan hapus run/klip."

  alias Anticeil.Core.Db
  alias Anticeil.Features.Studio.Handlers.Media
  alias Anticeil.Features.Studio.Runner

  def patch_step(run_id, step_id, params_patch) do
    case Db.query(~s|SELECT * FROM studio_step_run WHERE run_id = $1 AND step_id = $2 LIMIT 1|, [
           run_id,
           step_id
         ]) do
      {:ok, [step | _]} ->
        merged = Map.merge(decode_json(step["params"]) || %{}, params_patch || %{})

        Db.query(
          ~s|UPDATE studio_step_run SET params = $1::text::jsonb, status = 'pending', attempt = 0, output = NULL, error = NULL, lease_until = NULL, next_attempt_at = NULL, finished = NULL WHERE id = $2|,
          [Jason.encode!(merged), step["id"]]
        )

        reset_descendants(run_id, step_id)

        Db.query(~s|UPDATE studio_run SET status = 'running', finished = NULL WHERE id = $1|, [
          run_id
        ])

        {:ok, Runner.get_run(run_id)}

      _ ->
        {:error, :step_not_found}
    end
  end

  def delete_run(run_id) do
    case Db.query(~s|SELECT input FROM studio_run WHERE id = $1 LIMIT 1|, [run_id]) do
      {:ok, [row | _]} ->
        input = decode_json(row["input"]) || %{}
        Media.delete_file(input["videoPath"])

      _ ->
        :ok
    end

    File.rm_rf(Path.join(Media.work_dir(), to_string(run_id)))
    Db.query(~s|DELETE FROM studio_step_log WHERE run_id = $1|, [run_id])
    Db.query(~s|DELETE FROM studio_step_run WHERE run_id = $1|, [run_id])
    Db.query(~s|DELETE FROM studio_run WHERE id = $1|, [run_id])
    :ok
  end

  @cleanup_statuses ~w(failed canceled succeeded)

  def cleanup_statuses, do: @cleanup_statuses

  def delete_runs(user_id, statuses) do
    statuses = Enum.filter(Enum.map(statuses, &to_string/1), &(&1 in @cleanup_statuses))

    if statuses == [] do
      0
    else
      case Db.query(
             ~s|SELECT id, input FROM studio_run WHERE user_id = $1 AND status = ANY($2::text[])|,
             [user_id, statuses]
           ) do
        {:ok, rows} ->
          Enum.each(rows, fn row ->
            input = decode_json(row["input"]) || %{}
            Media.delete_file(input["videoPath"])
            File.rm_rf(Path.join(Media.work_dir(), to_string(row["id"])))
            Db.query(~s|DELETE FROM studio_step_log WHERE run_id = $1|, [row["id"]])
            Db.query(~s|DELETE FROM studio_step_run WHERE run_id = $1|, [row["id"]])
            Db.query(~s|DELETE FROM studio_run WHERE id = $1|, [row["id"]])
          end)

          length(rows)

        _ ->
          0
      end
    end
  end

  def delete_failed_runs(user_id), do: delete_runs(user_id, ["failed", "canceled"])

  def delete_clip(run_id, step_id, index) do
    case Db.query(~s|SELECT * FROM studio_step_run WHERE run_id = $1 AND step_id = $2 LIMIT 1|, [
           run_id,
           step_id
         ]) do
      {:ok, [step | _]} ->
        output = decode_json(step["output"]) || %{}
        clips = output["clips"]

        if is_list(clips) and index >= 0 and index < length(clips) do
          [removed] = Enum.slice(clips, index, 1)
          delete_clip_files(removed)
          remaining = List.delete_at(clips, index)

          updated =
            output
            |> Map.put("clips", remaining)
            |> Map.put("count", length(remaining))

          Db.query(~s|UPDATE studio_step_run SET output = $1::text::jsonb WHERE id = $2|, [
            Jason.encode!(updated),
            step["id"]
          ])

          {:ok, remaining}
        else
          {:error, :clip_not_found}
        end

      _ ->
        {:error, :step_not_found}
    end
  end

  defp reset_descendants(run_id, step_id) do
    case Db.query(~s|SELECT step_id, depends_on FROM studio_step_run WHERE run_id = $1|, [run_id]) do
      {:ok, rows} ->
        deps = Map.new(rows, fn row -> {row["step_id"], decode_json(row["depends_on"]) || []} end)

        [step_id]
        |> collect_descendants(deps, MapSet.new())
        |> MapSet.delete(step_id)
        |> Enum.each(fn id ->
          Db.query(
            ~s|UPDATE studio_step_run SET status = 'pending', attempt = 0, output = NULL, error = NULL, lease_until = NULL, next_attempt_at = NULL, finished = NULL WHERE run_id = $1 AND step_id = $2|,
            [run_id, id]
          )
        end)

        :ok

      _ ->
        :ok
    end
  end

  defp collect_descendants([], _deps, acc), do: acc

  defp collect_descendants([id | rest], deps, acc) do
    children =
      deps
      |> Enum.filter(fn {_other, depends_on} -> id in depends_on end)
      |> Enum.map(fn {other, _} -> other end)
      |> Enum.reject(&MapSet.member?(acc, &1))

    acc = Enum.reduce(children, MapSet.put(acc, id), &MapSet.put(&2, &1))
    collect_descendants(rest ++ children, deps, acc)
  end

  defp delete_clip_files(clip) when is_map(clip) do
    Enum.each(["clipPath", "rawClipPath", "subtitlePath"], fn key ->
      Media.delete_file(clip[key])
    end)
  end

  defp delete_clip_files(_clip), do: :ok

  defp decode_json(value) when is_map(value) or is_list(value), do: value

  defp decode_json(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> nil
    end
  end

  defp decode_json(_value), do: nil
end
