defmodule Anticeil.Features.Studio.RetryPolicyTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Studio.RetryPolicy

  test "parses the provider retry hint" do
    body = %{"error" => %{"message" => "Please try again in 3m20s."}}
    assert RetryPolicy.parse_hint(body) == 200_000

    assert RetryPolicy.parse_hint(%{"error" => %{"message" => "try again in 45s"}}) == 45_000
    assert RetryPolicy.parse_hint(%{"error" => %{"message" => "no hint"}}) == nil
    assert RetryPolicy.parse_hint(nil) == nil
  end

  test "rate limit waits for the hint or the default" do
    hinted = {:stt_failed, 429, %{"error" => %{"message" => "try again in 10s"}}}
    assert RetryPolicy.delay_ms(hinted, 1) == 10_000

    unhinted = {:llm_failed, 429, %{}}
    assert RetryPolicy.delay_ms(unhinted, 1) == 300_000
  end

  test "other errors use exponential backoff capped at ten minutes" do
    assert RetryPolicy.delay_ms(:boom, 1) == 30_000
    assert RetryPolicy.delay_ms(:boom, 2) == 60_000
    assert RetryPolicy.delay_ms(:boom, 100) == 600_000
  end
end
