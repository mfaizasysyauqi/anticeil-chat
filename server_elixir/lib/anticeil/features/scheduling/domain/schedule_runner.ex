defmodule Anticeil.Features.Scheduling.Domain.ScheduleRunner do
  alias Anticeil.Config.Env
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Community.AiCredits
  alias Anticeil.Features.Memory.Data.Memories
  alias Anticeil.Features.Scheduling.Data.Schedules

  @max_memories_in_prompt 40
  @max_output_chars 20_000

  def run(row) do
    schedule_id = row["id"]
    user_id = row["user_id"]
    limits = Plans.get_schedule_limits_for_plan(Plans.get_effective_user_plan(user_id))

    cond do
      Schedules.runs_since(user_id, 24) >= limits.maxRunsPerDay ->
        Schedules.record_run(schedule_id, user_id, "skipped", nil, "Batas run harian tercapai.")

      Env.omniroute_api_key() == "" ->
        Schedules.record_run(schedule_id, user_id, "error", nil, "Layanan AI belum dikonfigurasi.")

      true ->
        execute(row)
    end
  rescue
    error ->
      Schedules.record_run(row["id"], row["user_id"], "error", nil, Exception.message(error))
  end

  defp execute(row) do
    schedule_id = row["id"]
    user_id = row["user_id"]
    model_id = normalized_model(row["model_id"])

    case AiCredits.consume_ai_credits(%{
           userId: user_id,
           amount: 1,
           modelId: model_id,
           usingOwnApiKey: false
         }) do
      {:error, _status, payload} ->
        Schedules.pause(schedule_id)

        Schedules.record_run(
          schedule_id,
          user_id,
          "error",
          nil,
          to_string(payload["message"] || "Kredit AI tidak tersedia.")
        )

      {:ok, _credits} ->
        case call_atlas(model_id, user_id, row["prompt"] || "") do
          {:ok, output} ->
            Schedules.record_run(
              schedule_id,
              user_id,
              "success",
              String.slice(output, 0, @max_output_chars),
              nil
            )

          {:error, message} ->
            Schedules.record_run(schedule_id, user_id, "error", nil, message)
        end
    end
  end

  defp call_atlas(model_id, user_id, prompt) do
    memory_block =
      Memories.list(user_id)
      |> Enum.take(@max_memories_in_prompt)
      |> Enum.map(fn memory -> "- #{memory.content}" end)
      |> Enum.join("\n")

    messages = [
      %{
        role: "system",
        content: """
        Kamu adalah Atlas, asisten AI Anticeil. Ini adalah tugas terjadwal yang berjalan otomatis tanpa pengguna online.
        Jawab ringkas, mandiri, dan jangan meminta konfirmasi. Jangan mengklaim telah melakukan aksi yang tidak bisa kamu lakukan di mode ini.

        MEMORI PENGGUNA:
        #{if memory_block == "", do: "Belum ada memori tersimpan.", else: memory_block}
        """
      },
      %{role: "user", content: prompt}
    ]

    body = %{model: model_id, messages: messages, temperature: 0.2}

    headers = [
      {"authorization", "Bearer #{Env.omniroute_api_key()}"},
      {"http-referer", Env.frontend_url()},
      {"x-title", "Anticeil Atlas Schedule"}
    ]

    case Req.post("#{Env.omniroute_base_url()}/chat/completions",
           json: body,
           headers: headers,
           receive_timeout: 120_000,
           retry: false
         ) do
      {:ok, %{status: status, body: %{"choices" => [%{"message" => %{"content" => content}} | _]}}}
      when status in 200..299 and is_binary(content) ->
        {:ok, content}

      {:ok, %{status: status}} ->
        {:error, "AI upstream HTTP #{status}"}

      {:error, reason} ->
        {:error, "AI upstream unreachable: #{inspect(reason)}"}
    end
  end

  defp normalized_model(model_id) do
    trimmed = String.trim(to_string(model_id || ""))
    if trimmed == "", do: Env.omniroute_text_model(), else: trimmed
  end
end
