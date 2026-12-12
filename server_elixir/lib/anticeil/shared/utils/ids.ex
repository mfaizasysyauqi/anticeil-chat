defmodule AnticeilChatApi.Core.Ids do
  @alphabet ~c"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"

  def generate_ap_id(length \\ 21) do
    bytes = :crypto.strong_rand_bytes(length)

    for <<byte <- bytes>>, into: "" do
      <<Enum.at(@alphabet, rem(byte, length(@alphabet)))>>
    end
  end
end
