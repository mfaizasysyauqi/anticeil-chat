defmodule Anticeil.Features.Auth.Data.AvatarCache do
  @moduledoc """
  Menyimpan salinan lokal foto profil pihak ketiga (mis. Google) agar tidak
  bergantung pada URL hotlink yang bisa kedaluwarsa/diblokir.

  Kunci cache berbasis hash URL sumber: foto baru dari Google berarti URL baru,
  sehingga entri lama tidak pernah dipakai ulang.
  """

  alias Anticeil.Features.Media.Storage

  @allowed_hosts ["googleusercontent.com", "ggpht.com"]
  @extensions ["jpg", "png", "webp"]

  def mirror(identity_id, source_url) do
    cond do
      not is_binary(source_url) or source_url == "" ->
        source_url

      not allowed_url?(source_url) ->
        source_url

      true ->
        case find_cached(identity_id, source_url) do
          {:ok, key} ->
            public_url(key)

          :miss ->
            case fetch(source_url) do
              {:ok, body, extension} ->
                key = avatar_key(identity_id, source_url, extension)

                case Storage.get_media_cache_path(key) do
                  nil ->
                    source_url

                  path ->
                    File.write!(path, body)
                    public_url(key)
                end

              :error ->
                source_url
            end
        end
    end
  end

  def avatar_key(identity_id, source_url, extension) do
    hash =
      :crypto.hash(:sha256, to_string(source_url))
      |> Base.encode16(case: :lower)
      |> binary_part(0, 16)

    "avatars/#{identity_id}-#{hash}.#{extension}"
  end

  def allowed_url?(url) do
    case URI.parse(to_string(url)) do
      %URI{scheme: scheme, host: host} when scheme in ["http", "https"] and is_binary(host) ->
        Enum.any?(@allowed_hosts, &String.ends_with?(host, &1))

      _ ->
        false
    end
  end

  defp find_cached(identity_id, source_url) do
    Enum.find_value(@extensions, :miss, fn extension ->
      key = avatar_key(identity_id, source_url, extension)

      with path when not is_nil(path) <- Storage.get_media_cache_path(key),
           true <- File.exists?(path) do
        {:ok, key}
      else
        _ -> nil
      end
    end)
  end

  defp public_url(key), do: "/api/v1/media/#{key}"

  defp fetch(url) do
    case Req.get(url,
           headers: [{"user-agent", "Mozilla/5.0 (compatible; Anticeil/1.0)"}],
           receive_timeout: 10_000,
           retry: false
         ) do
      {:ok, %Req.Response{status: 200, body: body}} when is_binary(body) and body != "" ->
        {:ok, body, detect_extension(body)}

      _ ->
        :error
    end
  end

  defp detect_extension(<<0x89, "PNG", _::binary>>), do: "png"
  defp detect_extension(<<"RIFF", _::binary-size(4), "WEBP", _::binary>>), do: "webp"
  defp detect_extension(_body), do: "jpg"
end
