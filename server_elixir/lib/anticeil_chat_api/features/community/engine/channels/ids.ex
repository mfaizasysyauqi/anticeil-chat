defmodule AnticeilChatApi.Features.Community.Engine.Channels.Ids do
  def base36_now, do: System.system_time(:millisecond) |> Integer.to_string(36)

  def random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
