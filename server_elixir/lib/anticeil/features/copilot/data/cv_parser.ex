defmodule Anticeil.Features.Copilot.CvParser do
  @moduledoc """
  Pipeline CV copilot. Ekstraksi teks dan ringkasan heuristik (CPU-bound:
  inflate ZIP/PDF, scan byte, regex) dijalankan di worker Rust lewat
  `Anticeil.Shared.Compute.RustBridge`; IO (LLM, cache) tetap di Elixir.
  """

  require Logger

  alias Anticeil.Config.Env
  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Shared.Compute.RustBridge

  def extract_raw_cv_text(params) do
    payload = %{
      "rawText" => params[:rawText],
      "fileBase64" => params[:fileBase64],
      "fileName" => params[:fileName],
      "mimeType" => params[:mimeType]
    }

    case RustBridge.compute("cv.extract", payload) do
      {:ok, %{"text" => text}} when is_binary(text) ->
        text

      {:error, reason} ->
        Logger.warning("ekstraksi CV di worker Rust gagal: #{inspect(reason)}")
        ""
    end
  end

  def build_heuristic_cv_summary(text, file_name \\ nil) do
    payload = %{"text" => text, "fileName" => file_name}

    case RustBridge.compute("cv.summary", payload) do
      {:ok, summary} when is_map(summary) ->
        summary

      {:error, reason} ->
        Logger.warning("ringkasan CV di worker Rust gagal: #{inspect(reason)}")
        fallback_summary(text, file_name)
    end
  end

  def parse_and_cache_user_cv(user_id, params) do
    extracted = extract_raw_cv_text(params)

    if extracted == "" or String.replace(extracted, ~r/[^a-zA-Z0-9]/, "") |> String.length() < 15 do
      raise "Tidak ada teks yang dapat diekstrak dari file CV (pastikan PDF bukan scan gambar, atau tempel ringkasan CV sebagai teks)."
    end

    parsed = parse_with_groq(extracted, params)
    final_summary = parsed || build_heuristic_cv_summary(extracted, params[:fileName])
    Kv.set("copilot_cv_profile_#{user_id}", final_summary)
    final_summary
  end

  def get_cached_user_cv(user_id) do
    Kv.get("copilot_cv_profile_#{user_id}", nil)
  end

  defp fallback_summary(text, file_name) do
    %{
      "headline" => "Candidate Profile",
      "skills" => [],
      "roles" => [],
      "projects" => [],
      "metrics" => [],
      "summaryText" => String.slice(to_string(text), 0, 880),
      "rawExcerpt" => String.slice(to_string(text), 0, 1500),
      "fileName" => file_name,
      "updatedAt" => Time.now_iso()
    }
  end

  defp parse_with_groq(extracted, params) do
    groq_key = Env.groq_api_key()

    if groq_key == "" do
      nil
    else
      response =
        Req.post("https://api.groq.com/openai/v1/chat/completions",
          json: %{
            model: "llama-3.3-70b-versatile",
            temperature: 0.15,
            max_tokens: 450,
            response_format: %{type: "json_object"},
            messages: [
              %{
                role: "system",
                content:
                  "Extract a compact JSON summary from this resume for low-latency interview copilot prompting. Return strictly JSON with keys: headline (string), skills (string[] max 10), roles (string[] max 5), projects (string[] max 5), metrics (string[] max 6), summaryText (concise dense string <= 750 chars)."
              },
              %{
                role: "user",
                content:
                  "Target role: #{params[:roleHint] || "General"}\n\nResume text:\n#{String.slice(extracted, 0, 9000)}"
              }
            ]
          },
          headers: [{"authorization", "Bearer #{groq_key}"}],
          receive_timeout: 8_000,
          retry: false
        )

      case response do
        {:ok, %{status: status, body: data}} when status < 400 ->
          content =
            if is_map(data),
              do: get_in(data, ["choices", Access.at(0), "message", "content"]),
              else: nil

          case content && Jason.decode(content) do
            {:ok, obj} when is_map(obj) ->
              if is_binary(obj["summaryText"]) do
                %{
                  "headline" =>
                    String.slice(to_string(obj["headline"] || ""), 0, 140)
                    |> then(&if(&1 == "", do: "Candidate Profile", else: &1)),
                  "skills" => string_list(obj["skills"], 10),
                  "roles" => string_list(obj["roles"], 5),
                  "projects" => string_list(obj["projects"], 5),
                  "metrics" => string_list(obj["metrics"], 6),
                  "summaryText" => String.slice(obj["summaryText"], 0, 900),
                  "rawExcerpt" => String.slice(extracted, 0, 1500),
                  "fileName" => params[:fileName],
                  "updatedAt" => Time.now_iso()
                }
              end

            _ ->
              nil
          end

        _ ->
          nil
      end
    end
  end

  defp string_list(value, limit) when is_list(value) do
    value |> Enum.map(&to_string/1) |> Enum.take(limit)
  end

  defp string_list(_, _), do: []
end
