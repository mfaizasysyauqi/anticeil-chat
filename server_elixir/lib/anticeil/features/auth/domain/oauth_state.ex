defmodule Anticeil.Features.Auth.OAuthState do
  @moduledoc "State OAuth bertanda tangan untuk mencegah login CSRF."

  alias Anticeil.Config.Env

  @max_age_seconds 600

  def sign(provider_name, opts \\ []) do
    nonce = :crypto.strong_rand_bytes(18) |> Base.url_encode64(padding: false)

    payload =
      %{
        "p" => to_string(provider_name || "google"),
        "n" => nonce,
        "iat" => System.system_time(:second)
      }
      |> maybe_put_native(Keyword.get(opts, :native, false))
      |> maybe_put_redirect_uri(Keyword.get(opts, :redirect_uri))
      |> Jason.encode!()
      |> Base.url_encode64(padding: false)

    {payload <> "." <> signature(payload), nonce}
  end

  defp maybe_put_native(payload, true), do: Map.put(payload, "native", true)
  defp maybe_put_native(payload, _native), do: payload

  defp maybe_put_redirect_uri(payload, uri) when is_binary(uri) and uri != "",
    do: Map.put(payload, "r", uri)

  defp maybe_put_redirect_uri(payload, _uri), do: payload

  def verify(state) when is_binary(state) do
    case String.split(state, ".", parts: 2) do
      [payload, provided] ->
        with true <- secure_compare(signature(payload), provided),
             {:ok, raw} <- Base.url_decode64(payload, padding: false),
             {:ok, %{"p" => provider, "n" => nonce, "iat" => issued_at} = data} <-
               Jason.decode(raw),
             true <- is_integer(issued_at),
             true <- System.system_time(:second) - issued_at <= @max_age_seconds do
          {:ok,
           %{
             provider: provider,
             nonce: nonce,
             native: data["native"] == true,
             redirect_uri: data["r"]
           }}
        else
          _ -> :error
        end

      _ ->
        :error
    end
  end

  def verify(_), do: :error

  def matches_cookie?(nil, _nonce), do: true
  def matches_cookie?("", _nonce), do: true

  def matches_cookie?(cookie_nonce, nonce),
    do: secure_compare(to_string(cookie_nonce), to_string(nonce))

  defp signature(payload) do
    :crypto.mac(:hmac, :sha256, Env.jwt_secret(), payload)
    |> Base.url_encode64(padding: false)
  end

  defp secure_compare(expected, provided) do
    expected = to_string(expected)
    provided = to_string(provided)
    byte_size(expected) == byte_size(provided) and :crypto.hash_equals(expected, provided)
  end
end
