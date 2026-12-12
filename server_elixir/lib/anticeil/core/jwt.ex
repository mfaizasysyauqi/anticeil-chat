defmodule AnticeilChatApi.Core.Jwt do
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

    header = %{"alg" => "HS256", "typ" => "JWT", "kid" => "1"}

    signing_input =
      encode_segment(header) <> "." <> encode_segment(claims)

    signature = hmac(signing_input)
    signing_input <> "." <> Base.url_encode64(signature, padding: false)
  end

  def verify(token) when is_binary(token) do
    token = String.trim(token)

    with [_header, _payload, _signature] <- String.split(token, "."),
         [header_b64, payload_b64, signature_b64] <- String.split(token, "."),
         {:ok, header_json} <- decode_segment(header_b64),
         {:ok, header} <- Jason.decode(header_json),
         true <- header["alg"] == "HS256",
         {:ok, expected} <- Base.url_decode64(signature_b64, padding: false),
         actual = hmac(header_b64 <> "." <> payload_b64),
         true <-
           byte_size(expected) == byte_size(actual) and :crypto.hash_equals(expected, actual),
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

  defp valid_expiry?(%{"exp" => exp}) when is_number(exp) do
    exp > System.system_time(:second)
  end

  defp valid_expiry?(_), do: true

  defp hmac(data) do
    :crypto.mac(:hmac, :sha256, AnticeilChatApi.Config.Env.jwt_secret(), data)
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
