defmodule Anticeil.Features.Studio.Clients.ClipSelector do
  @moduledoc "Pemilih momen klip dari transkrip (LLM) dengan jalur injectable untuk test."

  alias Anticeil.Config.Env

  @max_transcript_chars 24_000
  @default_min_seconds 60
  @default_max_seconds 600
  @hard_floor_seconds 15

  def select(transcript, opts \\ %{}) do
    case Application.get_env(:anticeil_chat_api, :studio_clip_selector) do
      fun when is_function(fun, 2) -> fun.(transcript, opts)
      _ -> select_with_llm(transcript, opts)
    end
  end

  def configured? do
    is_function(Application.get_env(:anticeil_chat_api, :studio_clip_selector), 2) or
      Env.omniroute_api_key() != "" or Env.groq_api_key() != "" or Env.openai_api_key() != ""
  end

  defp select_with_llm(transcript, opts) do
    {base_url, key, model} =
      cond do
        Env.omniroute_api_key() != "" ->
          {Env.omniroute_base_url(), Env.omniroute_api_key(), Env.studio_clip_model()}

        Env.groq_api_key() != "" ->
          {"https://api.groq.com/openai/v1", Env.groq_api_key(), "openai/gpt-oss-120b"}

        Env.openai_api_key() != "" ->
          {"https://api.openai.com/v1", Env.openai_api_key(), "gpt-4o-mini"}

        true ->
          {nil, nil, nil}
      end

    if base_url == nil do
      {:error, :llm_not_configured}
    else
      max_clips = opts["maxClips"] || 3
      min_seconds = to_float(opts["minSeconds"] || @default_min_seconds)
      max_seconds = to_float(opts["maxSeconds"] || @default_max_seconds)

      case Req.post("#{String.trim_trailing(base_url, "/")}/chat/completions",
             headers: [{"authorization", "Bearer #{key}"}],
             json: %{
               model: model,
               temperature: 0.3,
               messages: [
                 %{role: "system", content: system_prompt(max_clips, min_seconds, max_seconds)},
                 %{role: "user", content: transcript_text(transcript)}
               ]
             },
             receive_timeout: 120_000,
             retry: false
           ) do
        {:ok, %{status: status, body: body}} when status < 400 and is_map(body) ->
          parse_response(body, max_seconds)

        {:ok, %{status: status, body: body}} ->
          {:error, {:llm_failed, status, body}}

        {:error, reason} ->
          {:error, reason}
      end
    end
  end

  defp system_prompt(max_clips, min_seconds, max_seconds) do
    """
    You are a long-form video editor building ready-to-publish clips. Pick up to #{max_clips} self-contained, engaging moments from the transcript.
    Each clip must be between #{round(min_seconds)} and #{round(max_seconds)} seconds long (1 to 10 minutes), start and end on sentence boundaries, and open with a strong hook.
    Score each clip from 0 to 100 for virality (hook strength, emotional pull, retention, shareability) and give one short reason in the transcript's language.
    Prefer complete stories or arguments over single sentences. Reply ONLY with JSON: {"clips":[{"start":0.0,"end":90.0,"title":"...","hook":"...","viralityScore":87,"reason":"..."}]}
    """
  end

  defp transcript_text(transcript) do
    segments = Map.get(transcript, "segments") || []

    if segments == [] do
      String.slice(Map.get(transcript, "text") || "", 0, @max_transcript_chars)
    else
      segments
      |> Enum.map(fn segment ->
        "[#{segment["start"]}-#{segment["end"]}] #{segment["text"]}"
      end)
      |> Enum.join("\n")
      |> String.slice(0, @max_transcript_chars)
    end
  end

  defp parse_response(body, max_seconds) do
    with [choice | _] <- body["choices"] || [],
         content when is_binary(content) <- get_in(choice, ["message", "content"]),
         {:ok, decoded} <- decode_json(content),
         clips when is_list(clips) <- decoded["clips"],
         normalized =
           clips |> Enum.map(&normalize_clip(&1, max_seconds)) |> Enum.reject(&is_nil/1),
         [_ | _] <- normalized do
      {:ok, normalized}
    else
      _ -> {:error, :invalid_llm_response}
    end
  end

  defp decode_json(content) do
    cleaned =
      content
      |> String.trim()
      |> String.trim_leading("```json")
      |> String.trim_leading("```")
      |> String.trim_trailing("```")
      |> String.trim()

    Jason.decode(cleaned)
  end

  defp normalize_clip(clip, max_seconds) when is_map(clip) do
    start_seconds = to_float(clip["start"])
    end_seconds = to_float(clip["end"])

    if end_seconds > start_seconds and start_seconds >= 0 do
      duration = end_seconds - start_seconds

      if duration >= @hard_floor_seconds do
        %{
          "start" => start_seconds,
          "end" => start_seconds + min(duration, max_seconds),
          "title" => to_string(clip["title"] || "Clip"),
          "hook" => to_string(clip["hook"] || ""),
          "viralityScore" => normalize_score(clip["viralityScore"]),
          "reason" => to_string(clip["reason"] || "")
        }
      end
    end
  end

  defp normalize_clip(_clip, _max_seconds), do: nil

  defp normalize_score(nil), do: nil

  defp normalize_score(value) when is_number(value),
    do: value |> round() |> max(0) |> min(100)

  defp normalize_score(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number |> round() |> max(0) |> min(100)
      :error -> nil
    end
  end

  defp normalize_score(_value), do: nil

  defp to_float(value) when is_number(value), do: value / 1

  defp to_float(value) when is_binary(value),
    do:
      (case Float.parse(value) do
         {n, _} -> n
         :error -> 0
       end)

  defp to_float(_value), do: 0
end
