defmodule AnticeilChatApi.Core.Hash do
  def sha256_hex(value) do
    :crypto.hash(:sha256, to_string(value)) |> Base.encode16(case: :lower)
  end

  def constant_time_equal(a, b) when is_binary(a) and is_binary(b) do
    byte_size(a) == byte_size(b) and :crypto.hash_equals(a, b)
  end

  def constant_time_equal(_, _), do: false
end
