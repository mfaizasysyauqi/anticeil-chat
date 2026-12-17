defmodule Anticeil.Core.SecretStore do
  @moduledoc """
  Enkripsi AES-256-GCM untuk nilai sensitif (token OAuth, connector, dsb.)
  sebelum ditulis ke penyimpanan key-value. Nilai lama yang masih plaintext
  tetap terbaca; nilai baru disimpan sebagai envelope terenkripsi.
  """

  require Logger

  @prefix "enc:v1:"
  @aad "anticeil-secret-store"
  @sensitive_markers ["connector", "oauth", "token", "secret", "credential", "password"]

  def sensitive_key?(key) do
    normalized = key |> to_string() |> String.downcase()
    Enum.any?(@sensitive_markers, &String.contains?(normalized, &1))
  end

  def encode_for_storage(key, value, key_material \\ configured_key()) do
    cond do
      not sensitive_key?(key) -> value
      is_nil(key_material) -> value
      true -> %{"__enc" => encrypt(Jason.encode!(value), key_material)}
    end
  end

  def decode_from_storage(value, key_material \\ configured_key()) do
    case value do
      %{"__enc" => encoded} when is_binary(encoded) ->
        with false <- is_nil(key_material),
             {:ok, plaintext} <- decrypt(encoded, key_material),
             {:ok, decoded} <- Jason.decode(plaintext) do
          decoded
        else
          _ ->
            Logger.warning("SecretStore tidak bisa mendekripsi nilai tersimpan")
            value
        end

      other ->
        other
    end
  end

  def encrypt(plaintext, key_material) do
    iv = :crypto.strong_rand_bytes(12)
    key = derive_key(key_material)

    {ciphertext, tag} =
      :crypto.crypto_one_time_aead(:aes_256_gcm, key, iv, plaintext, @aad, true)

    @prefix <> Base.url_encode64(iv <> tag <> ciphertext, padding: false)
  end

  def decrypt(encoded, key_material) do
    with true <- String.starts_with?(encoded, @prefix),
         {:ok, raw} <-
           Base.url_decode64(String.replace_prefix(encoded, @prefix, ""), padding: false),
         <<iv::binary-size(12), tag::binary-size(16), ciphertext::binary>> <- raw,
         plaintext when is_binary(plaintext) <-
           :crypto.crypto_one_time_aead(
             :aes_256_gcm,
             derive_key(key_material),
             iv,
             ciphertext,
             @aad,
             tag,
             false
           ) do
      {:ok, plaintext}
    else
      _ -> :error
    end
  end

  defp derive_key(key_material) do
    :crypto.hash(:sha256, to_string(key_material))
  end

  defp configured_key do
    case System.get_env("AP_ENCRYPTION_KEY") do
      nil -> nil
      raw -> if String.trim(raw) == "", do: nil, else: String.trim(raw)
    end
  end
end
