defmodule Anticeil.Features.Community.AutomodStrikes do
  @window_ms 10 * 60 * 1000
  @threshold 3
  @timeout_seconds 10 * 60

  def window_ms, do: @window_ms
  def threshold, do: @threshold
  def timeout_seconds, do: @timeout_seconds

  def record(strikes, hub_id, user_id, now) do
    key = {hub_id, user_id}
    recent = strikes |> Map.get(key, []) |> Enum.filter(&(now - &1 < @window_ms))

    if length(recent) + 1 >= @threshold do
      {Map.delete(strikes, key), :timeout}
    else
      {Map.put(strikes, key, [now | recent]), :recorded}
    end
  end

  def prune(strikes, now) do
    strikes
    |> Enum.filter(fn {_key, stamps} -> Enum.any?(stamps, &(now - &1 < @window_ms)) end)
    |> Map.new()
  end
end
