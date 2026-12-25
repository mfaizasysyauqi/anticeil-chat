defmodule Anticeil.Features.Studio.Runner do
  @moduledoc "Runner template studio: buat run dari DAG, klaim step, eksekusi, retry, dan finalisasi."

  alias Anticeil.Core.{Db, Ids}

  alias Anticeil.Features.Studio.{
    RetryPolicy,
    RunEditor,
    StepExecutor,
    StepLogs,
    Tables,
    TemplateRepository
  }

  alias Anticeil.Features.Studio.Domain.TemplateDefinition

  @step_lease "5 minutes"

  defdelegate create_template(params), to: TemplateRepository
  defdelegate fetch_template(template_id), to: TemplateRepository, as: :fetch
  defdelegate list_templates(owner_id), to: TemplateRepository, as: :list
  defdelegate patch_step(run_id, step_id, params_patch), to: RunEditor

  def create_run(%{template_id: template_id, user_id: user_id} = params) do
    Tables.ensure_studio_tables()

    case TemplateRepository.fetch(template_id) do
      nil ->
        {:error, :template_not_found}

      template ->
        with {:ok, definition} <-
               TemplateDefinition.validate(decode_json(template["definition"]) || %{}),
             {:ok, order} <- TemplateDefinition.execution_order(definition["steps"]) do
          run_id = Ids.generate_ap_id()
          input = params[:input] || %{}
          steps_by_id = Map.new(definition["steps"], &{&1["id"], &1})

          {:ok, _} =
            Db.query(
              ~s|INSERT INTO studio_run (id, template_id, template_version, user_id, status, input) VALUES ($1, $2, $3, $4, 'queued', $5::text::jsonb)|,
              [run_id, template_id, template["current_version"], user_id, Jason.encode!(input)]
            )

          Enum.each(order, fn step_id ->
            step = steps_by_id[step_id]

            {:ok, _} =
              Db.query(
                ~s|INSERT INTO studio_step_run (id, run_id, step_id, kind, depends_on, params, idempotency_key, max_attempts) VALUES ($1, $2, $3, $4, $5::text::jsonb, $6::text::jsonb, $7, $8)|,
                [
                  Ids.generate_ap_id(),
                  run_id,
                  step_id,
                  step["kind"],
                  Jason.encode!(step["dependsOn"] || []),
                  Jason.encode!(step["params"] || %{}),
                  "#{run_id}:#{step_id}",
                  max_attempts(step)
                ]
              )
          end)

          {:ok, get_run(run_id)}
        end
    end
  end

  def list_runs(user_id, template_id \\ nil) do
    Tables.ensure_studio_tables()

    {sql, params} =
      if template_id in [nil, ""] do
        {~s|SELECT * FROM studio_run WHERE user_id = $1 ORDER BY created DESC LIMIT 50|,
         [user_id]}
      else
        {~s|SELECT * FROM studio_run WHERE user_id = $1 AND template_id = $2 ORDER BY created DESC LIMIT 50|,
         [user_id, template_id]}
      end

    case Db.query(sql, params) do
      {:ok, rows} -> Enum.map(rows, &normalize_run/1)
      _ -> []
    end
  end

  def get_run(run_id) do
    case Db.query(~s|SELECT * FROM studio_run WHERE id = $1 LIMIT 1|, [run_id]) do
      {:ok, [run | _]} ->
        logs_by_step = StepLogs.by_step(run_id)

        steps =
          case Db.query(
                 ~s|SELECT * FROM studio_step_run WHERE run_id = $1 ORDER BY created ASC, step_id ASC|,
                 [run_id]
               ) do
            {:ok, rows} ->
              Enum.map(rows, fn row ->
                row
                |> normalize_step()
                |> Map.put("logs", Map.get(logs_by_step, row["id"], []))
              end)

            _ ->
              []
          end

        run
        |> normalize_run()
        |> Map.put("steps", steps)

      _ ->
        nil
    end
  end

  def fail_expired_steps do
    case Db.query(
           ~s|UPDATE studio_step_run SET status = 'failed', error = 'Lease habis: proses step berhenti', finished = NOW(), lease_until = NULL WHERE status = 'running' AND lease_until IS NOT NULL AND lease_until < NOW() AND attempt >= max_attempts RETURNING run_id|,
           []
         ) do
      {:ok, rows} ->
        rows |> Enum.map(& &1["run_id"]) |> Enum.uniq() |> Enum.each(&finalize_run/1)
        length(rows)

      _ ->
        0
    end
  end

  def execute_next_step do
    case claim_step() do
      nil -> :idle
      step -> execute_claimed(step)
    end
  end

  def claim_step do
    Tables.ensure_studio_tables()

    case Db.query(claim_sql(@step_lease), []) do
      {:ok, [step | _]} ->
        Db.query(
          ~s|UPDATE studio_run SET status = 'running', started = COALESCE(started, NOW()) WHERE id = $1 AND status IN ('queued', 'waiting')|,
          [step["run_id"]]
        )

        step = normalize_step(step)

        StepLogs.append(
          step,
          "Step diklaim (percobaan #{step["attempt"]}/#{step["max_attempts"]})"
        )

        step

      _ ->
        nil
    end
  end

  def resolve_waiting_step(run_id, step_id, output) do
    case Db.query(
           ~s|SELECT * FROM studio_step_run WHERE run_id = $1 AND step_id = $2 AND status = 'waiting' LIMIT 1|,
           [run_id, step_id]
         ) do
      {:ok, [step | _]} -> complete_step(step, output)
      _ -> {:error, :not_waiting}
    end
  end

  def retry_step(run_id, step_id) do
    case Db.query(
           ~s|UPDATE studio_step_run SET status = 'pending', attempt = 0, error = NULL, lease_until = NULL, next_attempt_at = NULL WHERE run_id = $1 AND step_id = $2 AND status = 'failed' RETURNING *|,
           [run_id, step_id]
         ) do
      {:ok, [step | _]} ->
        Db.query(~s|UPDATE studio_run SET status = 'running', finished = NULL WHERE id = $1|, [
          run_id
        ])

        normalize_step(step)

      _ ->
        {:error, :not_failed}
    end
  end

  def finalize_run(run_id) do
    statuses =
      case Db.query(~s|SELECT status FROM studio_step_run WHERE run_id = $1|, [run_id]) do
        {:ok, rows} -> Enum.map(rows, & &1["status"])
        _ -> []
      end

    cond do
      statuses != [] and Enum.all?(statuses, &(&1 == "succeeded")) ->
        Db.query(~s|UPDATE studio_run SET status = 'succeeded', finished = NOW() WHERE id = $1|, [
          run_id
        ])

        :succeeded

      Enum.any?(statuses, &(&1 == "failed")) ->
        Db.query(~s|UPDATE studio_run SET status = 'failed', finished = NOW() WHERE id = $1|, [
          run_id
        ])

        :failed

      true ->
        Db.query(
          ~s|UPDATE studio_run SET status = 'running' WHERE id = $1 AND status = 'waiting'|,
          [
            run_id
          ]
        )

        :running
    end
  end

  def cancel_run(run_id) do
    Db.query(
      ~s|UPDATE studio_run SET status = 'canceled', finished = NOW() WHERE id = $1 AND status NOT IN ('succeeded', 'failed', 'canceled')|,
      [run_id]
    )

    Db.query(
      ~s|UPDATE studio_step_run SET status = 'canceled', lease_until = NULL WHERE run_id = $1 AND status IN ('pending', 'retrying', 'waiting')|,
      [run_id]
    )

    :ok
  end

  @permanent_errors [
    :stt_not_configured,
    :llm_not_configured,
    :handler_not_configured,
    :missing_audio_input,
    :missing_transcript,
    :missing_transcript_segments,
    :missing_video_input,
    :missing_clips,
    :ffmpeg_unavailable,
    :ffprobe_unavailable,
    :path_outside_work_dir,
    :input_not_found,
    :invalid_time_range
  ]

  defp execute_claimed(step) do
    run = fetch_run_row(step["run_id"])

    context = %{
      "run" => run,
      "step" => step,
      "input" => (run && run["input"]) || %{},
      "context" => (run && run["context"]) || %{},
      "upstream" => upstream_outputs(step["run_id"])
    }

    StepLogs.append(step, "Menjalankan handler #{step["kind"]}")

    case safe_run(step, context) do
      {:ok, output} -> complete_step(step, output)
      {:wait, reason} -> wait_step(step, reason)
      {:error, reason} -> fail_step(step, reason)
    end
  end

  defp safe_run(step, context) do
    StepExecutor.run(step, context)
  rescue
    error -> {:error, Exception.message(error)}
  end

  defp upstream_outputs(run_id) do
    case Db.query(
           ~s|SELECT step_id, output FROM studio_step_run WHERE run_id = $1 AND status = 'succeeded'|,
           [run_id]
         ) do
      {:ok, rows} ->
        Map.new(rows, fn row -> {row["step_id"], decode_json(row["output"]) || %{}} end)

      _ ->
        %{}
    end
  end

  defp complete_step(step, output) do
    StepLogs.append(step, "Step selesai")

    Db.query(
      ~s|UPDATE studio_step_run SET status = 'succeeded', output = $1::text::jsonb, finished = NOW(), lease_until = NULL WHERE id = $2|,
      [Jason.encode!(output || %{}), step["id"]]
    )

    finalize_run(step["run_id"])
    {:ok, :succeeded}
  end

  defp wait_step(step, reason) do
    StepLogs.append(step, "Menunggu: #{reason}")

    Db.query(
      ~s|UPDATE studio_step_run SET status = 'waiting', lease_until = NULL, output = $1::text::jsonb WHERE id = $2|,
      [Jason.encode!(%{"waitingFor" => to_string(reason)}), step["id"]]
    )

    Db.query(~s|UPDATE studio_run SET status = 'waiting' WHERE id = $1 AND status = 'running'|, [
      step["run_id"]
    ])

    {:ok, :waiting}
  end

  defp fail_step(step, reason) do
    message = format_reason(reason)
    StepLogs.append(step, "Gagal: #{message}", "error")

    if step["attempt"] >= step["max_attempts"] or permanent_error?(reason) do
      Db.query(
        ~s|UPDATE studio_step_run SET status = 'failed', error = $1, finished = NOW(), lease_until = NULL WHERE id = $2|,
        [message, step["id"]]
      )

      finalize_run(step["run_id"])
      {:error, :failed}
    else
      delay_ms = RetryPolicy.delay_ms(reason, step["attempt"])
      next_attempt_at = DateTime.utc_now() |> DateTime.add(div(delay_ms, 1000), :second)

      StepLogs.append(step, "Dicoba ulang setelah #{div(delay_ms, 1000)} dtk", "warn")

      Db.query(
        ~s|UPDATE studio_step_run SET status = 'retrying', error = $1, lease_until = NULL, next_attempt_at = $2 WHERE id = $3|,
        [message, next_attempt_at, step["id"]]
      )

      {:error, :retrying}
    end
  end

  defp fetch_run_row(run_id) do
    case Db.query(~s|SELECT * FROM studio_run WHERE id = $1 LIMIT 1|, [run_id]) do
      {:ok, [run | _]} -> normalize_run(run)
      _ -> nil
    end
  end

  defp normalize_run(run) do
    run
    |> Map.put("input", decode_json(run["input"]) || %{})
    |> Map.put("context", decode_json(run["context"]) || %{})
    |> Map.put("quote", decode_json(run["quote"]))
  end

  defp normalize_step(step) do
    step
    |> Map.put("depends_on", decode_json(step["depends_on"]) || [])
    |> Map.put("params", decode_json(step["params"]) || %{})
    |> Map.put("input", decode_json(step["input"]))
    |> Map.put("output", decode_json(step["output"]))
  end

  defp max_attempts(step) do
    raw = get_in(step, ["retry", "maxAttempts"])

    case raw do
      value when is_integer(value) -> value |> max(1) |> min(5)
      _ -> 3
    end
  end

  @error_messages %{
    stt_not_configured:
      "Layanan transkripsi belum dikonfigurasi. Isi AP_OMNIROUTE_API_KEY atau GROQ_API_KEY di environment.",
    llm_not_configured:
      "Layanan AI belum dikonfigurasi. Isi AP_OMNIROUTE_API_KEY di environment.",
    handler_not_configured: "Handler untuk step ini belum tersedia.",
    missing_audio_input: "Input audio tidak ditemukan. Jalankan step extract dulu.",
    missing_transcript: "Transcript tidak ditemukan. Jalankan step transcribe dulu.",
    missing_transcript_segments: "Transcript tidak berisi segment teks.",
    missing_video_input: "File video belum dipilih.",
    missing_clips: "Daftar klip kosong. Jalankan step pemilihan klip dulu.",
    ffmpeg_unavailable: "ffmpeg tidak tersedia di server.",
    ffprobe_unavailable: "ffprobe tidak tersedia di server.",
    path_outside_work_dir: "Path file berada di luar direktori kerja Studio.",
    input_not_found: "File input tidak ditemukan.",
    invalid_time_range: "Rentang waktu klip tidak valid."
  }

  defp format_reason(reason) when is_binary(reason), do: reason

  defp format_reason(reason) when is_atom(reason) do
    Map.get(@error_messages, reason, Atom.to_string(reason))
  end

  defp format_reason({reason, detail}) when is_atom(reason) do
    case Map.get(@error_messages, reason) do
      nil -> "#{reason}: #{inspect(detail)}"
      message -> message
    end
  end

  defp format_reason(reason), do: inspect(reason)

  defp permanent_error?(reason) when is_atom(reason), do: reason in @permanent_errors
  defp permanent_error?({reason, _detail}) when is_atom(reason), do: reason in @permanent_errors
  defp permanent_error?(_reason), do: false

  defp decode_json(value) when is_map(value) or is_list(value), do: value

  defp decode_json(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> nil
    end
  end

  defp decode_json(_value), do: nil

  defp claim_sql(lease) do
    """
    UPDATE studio_step_run AS s
    SET status = 'running',
        attempt = s.attempt + 1,
        lease_until = NOW() + interval '#{lease}',
        started = NOW()
    WHERE s.id = (
      SELECT candidate.id
      FROM studio_step_run AS candidate
      WHERE (candidate.status IN ('pending', 'retrying')
        OR (candidate.status = 'running' AND candidate.lease_until IS NOT NULL AND candidate.lease_until < NOW() AND candidate.attempt < candidate.max_attempts))
        AND (candidate.next_attempt_at IS NULL OR candidate.next_attempt_at <= NOW())
        AND (candidate.lease_until IS NULL OR candidate.lease_until < NOW())
        AND EXISTS (
          SELECT 1 FROM studio_run r
          WHERE r.id = candidate.run_id AND r.status IN ('queued', 'running', 'waiting')
        )
        AND NOT EXISTS (
          SELECT 1
          FROM jsonb_array_elements_text(candidate.depends_on) AS dep(step_id)
          JOIN studio_step_run AS upstream
            ON upstream.run_id = candidate.run_id AND upstream.step_id = dep.step_id
          WHERE upstream.status <> 'succeeded'
        )
      ORDER BY candidate.created
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING s.*
    """
  end
end
