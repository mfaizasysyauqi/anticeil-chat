defmodule Anticeil.Features.Studio.RetryPolicy do
  @moduledoc "Menentukan jeda sebelum step studio dicoba ulang (backoff / rate limit)."

  @base_ms 30_000
  @max_ms 600_000
  @rate_limit_default_ms 300_000

  def delay_ms(reason, attempt) do
    rate_limit_delay(reason) || backoff(attempt)
  end

  def backoff(attempt), do: min(@base_ms * max(attempt, 1), @max_ms)

  def parse_hint(body) when is_map(body) do
    message = get_in(body, ["error", "message"]) || to_string(body["message"] || "")

    case Regex.run(~r/try again in (?:(\d+)m)?(\d+)s/i, message) do
      [_, "", seconds] ->
        String.to_integer(seconds) * 1000

      [_, minutes, seconds] ->
        (String.to_integer(minutes) * 60 + String.to_integer(seconds)) * 1000

      _ ->
        nil
    end
  end

  def parse_hint(_body), do: nil

  defp rate_limit_delay({_kind, 429, body}), do: parse_hint(body) || @rate_limit_default_ms
  defp rate_limit_delay(_reason), do: nil
end
