defmodule Anticeil.Features.Media.Storage do
  alias Anticeil.Config.Env

  def is_s3_configured? do
    Env.s3_endpoint() != "" and Env.s3_bucket() != "" and Env.s3_access_key_id() != "" and
      Env.s3_secret_access_key() != ""
  end

  def sign_and_send_s3(method, s3_key, body \\ nil, content_type \\ nil) do
    endpoint = String.replace(Env.s3_endpoint(), ~r/\/+$/, "")
    bucket = Env.s3_bucket()
    region = if Env.s3_region() != "", do: Env.s3_region(), else: "auto"

    encoded_path =
      "/#{bucket}/" <> (s3_key |> String.split("/") |> Enum.map(&URI.encode/1) |> Enum.join("/"))

    target_url = endpoint <> encoded_path
    uri = URI.parse(target_url)

    now = DateTime.utc_now()
    amz_date = format_amz_date(now)
    date_stamp = String.slice(amz_date, 0, 8)
    payload_hash = :crypto.hash(:sha256, body || "") |> Base.encode16(case: :lower)

    host = if uri.port in [nil, 80, 443], do: uri.host, else: "#{uri.host}:#{uri.port}"

    headers =
      %{
        "host" => host,
        "x-amz-content-sha256" => payload_hash,
        "x-amz-date" => amz_date
      }
      |> then(fn map ->
        if content_type, do: Map.put(map, "content-type", content_type), else: map
      end)

    sorted_keys = headers |> Map.keys() |> Enum.sort()

    canonical_headers =
      Enum.map(sorted_keys, fn key -> "#{key}:#{headers[key]}\n" end) |> Enum.join()

    signed_headers = Enum.join(sorted_keys, ";")

    canonical_request =
      "#{String.upcase(to_string(method))}\n#{uri.path}\n\n#{canonical_headers}\n#{signed_headers}\n#{payload_hash}"

    scope = "#{date_stamp}/#{region}/s3/aws4_request"

    string_to_sign =
      "AWS4-HMAC-SHA256\n#{amz_date}\n#{scope}\n#{:crypto.hash(:sha256, canonical_request) |> Base.encode16(case: :lower)}"

    k_date = hmac("AWS4#{Env.s3_secret_access_key()}", date_stamp)
    k_region = hmac(k_date, region)
    k_service = hmac(k_region, "s3")
    k_signing = hmac(k_service, "aws4_request")
    signature = hmac(k_signing, string_to_sign) |> Base.encode16(case: :lower)

    authorization =
      "AWS4-HMAC-SHA256 Credential=#{Env.s3_access_key_id()}/#{scope}, SignedHeaders=#{signed_headers}, Signature=#{signature}"

    request_headers =
      headers
      |> Map.delete("host")
      |> Map.to_list()
      |> then(fn list -> [{"authorization", authorization} | list] end)

    options = [
      method: method |> to_string() |> String.upcase() |> String.to_atom(),
      url: target_url,
      headers: request_headers,
      decode_body: false,
      retry: false,
      receive_timeout: 30_000
    ]

    options = if body, do: Keyword.put(options, :body, body), else: options

    case Req.request(options) do
      {:ok, %Req.Response{status: status, body: response_body}} ->
        %{ok: status in 200..299, status: status, body: response_body}

      {:error, error} ->
        %{ok: false, status: 0, body: inspect(error)}
    end
  end

  def get_media_cache_path(s3_key) do
    media_dir = Path.expand("cache/media", File.cwd!())
    File.mkdir_p!(media_dir)

    safe_name =
      s3_key
      |> to_string()
      |> String.replace(~r/[^a-zA-Z0-9._-]/, "_")
      |> String.replace(~r/^\.+/, "")

    if safe_name in ["", ".", ".."] do
      nil
    else
      resolved = Path.expand(safe_name, media_dir)
      relative = Path.relative_to(resolved, media_dir)

      if String.starts_with?(relative, "..") or Path.type(relative) == :absolute do
        nil
      else
        resolved
      end
    end
  end

  def extract_s3_key_from_media_ref(url_or_key) do
    raw = url_or_key |> to_string() |> String.trim()

    cond do
      raw == "" or String.starts_with?(raw, "data:") or String.starts_with?(raw, "blob:") ->
        nil

      not String.contains?(raw, "://") and not String.starts_with?(raw, "/") ->
        raw

      true ->
        uri = URI.parse(raw)
        path = uri.path || ""
        marker = "/community/media/"

        case :binary.match(path, marker) do
          {index, length} ->
            path
            |> String.slice((index + length)..-1//1)
            |> URI.decode()

          :nomatch ->
            cdn = Env.s3_public_url()

            if cdn != "" and String.starts_with?(raw, cdn) do
              raw |> String.replace_prefix(cdn, "") |> String.replace(~r/^\/+/, "")
            else
              nil
            end
        end
    end
  end

  def delete_stored_media_object(s3_key) do
    if s3_key in [nil, ""] do
      :ok
    else
      if is_s3_configured?() do
        result = sign_and_send_s3("DELETE", s3_key)

        if not result.ok and result.status != 404 do
          raise "R2 DELETE failed with status #{result.status}"
        end
      end

      local_path = get_media_cache_path(s3_key)

      if local_path != nil and File.exists?(local_path) do
        File.rm(local_path)
      end

      if local_path != nil do
        for ext <- ["jpg", "png"] do
          thumb_path = "#{local_path}.thumb.#{ext}"
          if File.exists?(thumb_path), do: File.rm(thumb_path)
        end
      end

      :ok
    end
  end

  defp hmac(key, data), do: :crypto.mac(:hmac, :sha256, key, data)

  defp format_amz_date(datetime) do
    datetime
    |> DateTime.truncate(:second)
    |> Calendar.strftime("%Y%m%dT%H%M%SZ")
  end
end
