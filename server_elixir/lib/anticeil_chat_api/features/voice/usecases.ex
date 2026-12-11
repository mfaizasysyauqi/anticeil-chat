defmodule AnticeilChatApi.Features.Voice.Usecases do
  alias AnticeilChatApi.Features.Voice.Types

  def with_defaults(defaults, stored) do
    stored = if is_map(stored), do: stored, else: %{}

    Map.new(defaults, fn {key, default} ->
      {key, fetch_any(stored, key, default)}
    end)
  end

  def merge_dub_preferences(opts) do
    patch = opts[:patch] || %{}

    Types.default_dub_prefs()
    |> with_defaults(opts[:existing])
    |> then(fn prefs ->
      case fetch_any(patch, :sourceLang, nil) do
        value when is_binary(value) and value != "" -> Map.put(prefs, :sourceLang, value)
        _ -> prefs
      end
    end)
    |> then(fn prefs ->
      case fetch_any(patch, :targetLang, nil) do
        value when is_binary(value) and value != "" -> Map.put(prefs, :targetLang, value)
        _ -> prefs
      end
    end)
    |> then(fn prefs ->
      prefs
      |> merge_boolean(patch, :autoDubEnabled)
      |> merge_boolean(patch, :autoVadEnabled)
      |> merge_boolean(patch, :broadcastToCall)
      |> merge_boolean(patch, :listenToPeers)
    end)
    |> then(fn prefs ->
      case fetch_any(patch, :ttsEngine, nil) do
        value when value in ["browser", "openai", "elevenlabs"] ->
          Map.put(prefs, :ttsEngine, value)

        _ ->
          prefs
      end
    end)
    |> then(fn prefs ->
      case fetch_any(patch, :elevenLabsKey, nil) do
        value when is_binary(value) -> Map.put(prefs, :elevenLabsKey, String.trim(value))
        _ -> prefs
      end
    end)
  end

  def merge_interview_context(opts) do
    patch = opts[:patch] || %{}

    Types.default_interview_context()
    |> with_defaults(opts[:existing])
    |> then(fn context ->
      case fetch_any(patch, :roleTitle, nil) do
        value when is_binary(value) -> Map.put(context, :roleTitle, String.slice(value, 0, 200))
        _ -> context
      end
    end)
    |> then(fn context ->
      case fetch_any(patch, :candidateBio, nil) do
        value when is_binary(value) ->
          Map.put(context, :candidateBio, String.slice(value, 0, 8000))

        _ ->
          context
      end
    end)
    |> then(fn context ->
      case fetch_any(patch, :speechLang, nil) do
        value when value in ["en-US", "id-ID"] -> Map.put(context, :speechLang, value)
        _ -> context
      end
    end)
  end

  def build_interview_prompt(opts) do
    reply_lang = opts[:replyLang]
    role_title = opts[:roleTitle]
    candidate_bio = opts[:candidateBio]
    history_context = opts[:historyContext]
    speaker = opts[:speaker]
    question = opts[:question]

    [
      "Target Language: #{reply_lang} (match the language of the interviewer's question if different).",
      if(role_title != "", do: "Target Role: #{role_title}", else: ""),
      if(candidate_bio != "", do: "Candidate Background / CV / JD:\n#{candidate_bio}", else: ""),
      if(history_context != "", do: "Previous Interview Context:\n#{history_context}", else: ""),
      "Detected Speaker: #{speaker}",
      "Format:",
      "1. **Poin Inti** (2-3 concise scannable bullets)",
      "2. **Draft Jawaban Siap Ucap** (natural spoken answer; use STAR method for behavioral questions, concrete metrics/architecture for technical questions)",
      "Current Question / Context: \"#{question}\""
    ]
    |> Enum.reject(&(&1 == ""))
    |> Enum.join("\n\n")
  end

  def format_recent_interview_history(recent_history) do
    if is_list(recent_history) do
      recent_history
      |> Enum.take(4)
      |> Enum.reverse()
      |> Enum.map(fn entry ->
        "Q (#{entry[:speaker] || entry["speaker"] || "Interviewer"}): #{entry[:question] || entry["question"]}\nA: #{String.slice(to_string(entry[:answer] || entry["answer"] || ""), 0, 500)}"
      end)
      |> Enum.join("\n---\n")
    else
      ""
    end
  end

  defp merge_boolean(prefs, patch, key) do
    case fetch_any(patch, key, nil) do
      value when is_boolean(value) -> Map.put(prefs, key, value)
      _ -> prefs
    end
  end

  defp fetch_any(map, key, default) do
    cond do
      is_map(map) and Map.has_key?(map, key) -> map[key]
      is_map(map) and Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> default
    end
  end
end
