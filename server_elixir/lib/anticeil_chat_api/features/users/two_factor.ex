defmodule AnticeilChatApi.Features.Users.TwoFactor do
  @alphabet ~c"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"

  def generate_base32_secret(length \\ 16) do
    bytes = :crypto.strong_rand_bytes(length)

    for <<byte <- bytes>>, into: "" do
      <<Enum.at(@alphabet, rem(byte, length(@alphabet)))>>
    end
  end

  def decode_base32_secret(base32) do
    values = @alphabet |> Enum.with_index() |> Map.new()

    bits =
      base32
      |> to_string()
      |> String.upcase()
      |> String.replace(~r/[^A-Z2-7]/, "")
      |> String.graphemes()
      |> Enum.map(fn char ->
        value = Map.get(values, char |> String.to_charlist() |> hd(), 0)
        value |> Integer.to_string(2) |> String.pad_leading(5, "0")
      end)
      |> Enum.join()

    bits
    |> String.to_charlist()
    |> Enum.chunk_every(8)
    |> Enum.filter(&(length(&1) == 8))
    |> Enum.map(fn chunk -> chunk |> List.to_string() |> String.to_integer(2) end)
    |> :binary.list_to_bin()
  end

  def verify_totp_code(secret, raw_code, window_steps \\ 1) do
    code = raw_code |> to_string() |> String.replace(~r/\s+/, "")

    with true <- Regex.match?(~r/^\d{6}$/, code),
         true <- secret not in [nil, ""],
         key when byte_size(key) >= 4 <- decode_base32_secret(secret) do
      step = div(System.system_time(:millisecond), 30_000)

      Enum.any?(-window_steps..window_steps, fn offset ->
        counter = <<step + offset::big-64>>
        digest = :crypto.mac(:hmac, :sha, key, counter)
        dyn_offset = :binary.last(digest) |> Bitwise.band(0x0F)

        bin_code =
          Bitwise.band(:binary.at(digest, dyn_offset), 0x7F) * 16_777_216 +
            :binary.at(digest, dyn_offset + 1) * 65_536 +
            :binary.at(digest, dyn_offset + 2) * 256 +
            :binary.at(digest, dyn_offset + 3)

        expected = rem(bin_code, 1_000_000) |> Integer.to_string() |> String.pad_leading(6, "0")
        byte_size(expected) == byte_size(code) and :crypto.hash_equals(expected, code)
      end)
    else
      _ -> false
    end
  end

  def generate_secure_backup_codes(count \\ 8) do
    charset = ~c"ABCDEFGHJKLMNPQRSTUVWXYZ234567"

    for _ <- 1..count do
      bytes = :crypto.strong_rand_bytes(8) |> :binary.bin_to_list()

      encode = fn byte_list ->
        byte_list
        |> Enum.map(fn byte -> <<Enum.at(charset, rem(byte, length(charset)))>> end)
        |> Enum.join()
      end

      "#{encode.(Enum.take(bytes, 4))}-#{encode.(Enum.drop(bytes, 4))}"
    end
  end
end
