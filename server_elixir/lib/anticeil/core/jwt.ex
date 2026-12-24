defmodule Anticeil.Core.Jwt do
  @moduledoc """
  JWT signer/verifier. Memakai HS256 (`AP_JWT_SECRET`) secara default, dan
  otomatis beralih ke RS256 bila `AP_JWT_PRIVATE_KEY` (PEM) dikonfigurasi.
  Verifikasi menerima HS256 maupun RS256 (dengan `AP_JWT_PUBLIC_KEY`).
  """

  @issuer "activepieces"
  @default_expiry 7 * 24 * 3600

  def sign(payload, expires_in_seconds \\ @default_expiry) do
    now = System.system_time(:second)

    claims =
      payload
      |> stringify_keys()
      |> Map.put("iss", @issuer)
      |> Map.put("iat", now)
      |> Map.put("exp", now + expires_in_seconds)

    case private_key() do
      nil -> sign_hs256(claims)
      key -> sign_rs256(claims, key)
    end
  end

  def verify(token) when is_binary(token) do
    token = String.trim(token)

    with [header_b64, payload_b64, signature_b64] <- String.split(token, "."),
         {:ok, header_json} <- decode_segment(header_b64),
         {:ok, header} <- Jason.decode(header_json),
         {:ok, signature} <- Base.url_decode64(signature_b64, padding: false),
         true <- signature_valid?(header["alg"], header_b64 <> "." <> payload_b64, signature),
         {:ok, payload_json} <- decode_segment(payload_b64),
         {:ok, payload} <- Jason.decode(payload_json),
         true <- valid_expiry?(payload) do
      payload
    else
      _ -> nil
    end
  end

  def verify(_), do: nil

  def sign_raw(payload) do
    header = %{"alg" => "HS256", "typ" => "JWT"}
    signing_input = encode_segment(header) <> "." <> encode_segment(payload)
    signing_input <> "." <> Base.url_encode64(hmac(signing_input), padding: false)
  end

  defp sign_hs256(claims) do
    header = %{"alg" => "HS256", "typ" => "JWT", "kid" => "1"}
    signing_input = encode_segment(header) <> "." <> encode_segment(claims)
    signing_input <> "." <> Base.url_encode64(hmac(signing_input), padding: false)
  end

  defp sign_rs256(claims, key) do
    header = %{"alg" => "RS256", "typ" => "JWT", "kid" => "rs256"}
    signing_input = encode_segment(header) <> "." <> encode_segment(claims)
    signature = :public_key.sign(signing_input, :sha256, key)
    signing_input <> "." <> Base.url_encode64(signature, padding: false)
  end

  defp signature_valid?("HS256", signing_input, signature) do
    actual = hmac(signing_input)
    byte_size(signature) == byte_size(actual) and :crypto.hash_equals(signature, actual)
  end

  defp signature_valid?("RS256", signing_input, signature) do
    case public_key() do
      nil -> false
      key -> :public_key.verify(signing_input, :sha256, signature, key)
    end
  rescue
    _ -> false
  end

  defp signature_valid?(_alg, _signing_input, _signature), do: false

  defp private_key do
    decode_pem(Anticeil.Config.Env.jwt_private_key())
  end

  defp public_key do
    case decode_pem(Anticeil.Config.Env.jwt_public_key()) do
      nil ->
        case private_key() do
          {:RSAPrivateKey, _, modulus, public_exponent, _, _, _, _, _, _, _} ->
            {:RSAPublicKey, modulus, public_exponent}

          _ ->
            nil
        end

      key ->
        key
    end
  end

  defp decode_pem(""), do: nil

  defp decode_pem(pem) do
    case :public_key.pem_decode(pem) do
      [entry | _] -> :public_key.pem_entry_decode(entry)
      _ -> nil
    end
  rescue
    _ -> nil
  end

  defp valid_expiry?(%{"exp" => exp}) when is_number(exp) do
    exp > System.system_time(:second)
  end

  defp valid_expiry?(_), do: false

  defp hmac(data) do
    :crypto.mac(:hmac, :sha256, Anticeil.Config.Env.jwt_secret(), data)
  end

  defp encode_segment(map) do
    map |> Jason.encode!() |> Base.url_encode64(padding: false)
  end

  defp decode_segment(segment) do
    case Base.url_decode64(segment, padding: false) do
      {:ok, decoded} -> {:ok, decoded}
      :error -> :error
    end
  end

  defp stringify_keys(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), stringify_keys(value)} end)
  end

  defp stringify_keys(list) when is_list(list), do: Enum.map(list, &stringify_keys/1)
  defp stringify_keys(value), do: value
end
