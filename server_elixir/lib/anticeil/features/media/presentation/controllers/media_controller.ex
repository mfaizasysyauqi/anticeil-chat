defmodule Anticeil.Features.Media.Presentation.Controllers.MediaController do
  use AnticeilWeb, :controller

  import AnticeilWeb.Helpers

  alias Anticeil.Config.Env
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Media.{Constants, Storage, UploadType}
  alias Anticeil.Features.Media.Retention.{Attachments, State}

  @thumb_source_exts ["png", "jpg", "jpeg", "webp"]
  @default_thumb_dimension 256
  @max_thumb_dimension 1024

  @mime_map %{
    "jpg" => "image/jpeg",
    "jpeg" => "image/jpeg",
    "png" => "image/png",
    "apng" => "image/apng",
    "webp" => "image/webp",
    "gif" => "image/gif",
    "svg" => "image/svg+xml",
    "mp4" => "video/mp4",
    "webm" => "video/webm",
    "mp3" => "audio/mpeg",
    "wav" => "audio/wav",
    "ogg" => "audio/ogg",
    "m4a" => "audio/mp4",
    "pdf" => "application/pdf"
  }

  def retention_status(conn, params) do
    user_id = principal_user_id(conn.assigns[:principal])
    colony_id = (params["colonyId"] || "") |> to_string() |> String.trim()
    pause_maps = State.get_active_pause_maps()

    json(conn, %{
      graceDays: round(Constants.media_retention_seconds() / 86_400),
      personalPaused:
        user_id not in ["", "default-user"] and
          MapSet.member?(pause_maps.activePersonalUsers, user_id),
      colonyPaused: colony_id != "" and MapSet.member?(pause_maps.boostedColonies, colony_id)
    })
  end

  def upload(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, auth_user_id, conn} ->
        case extract_upload(body) do
          {:error, message} ->
            conn |> put_status(400) |> json(%{error: message})

          {:ok, filename, buffer, meta} ->
            store_uploaded_buffer(conn, auth_user_id, filename, buffer, meta)
        end
    end
  end

  defp extract_upload(%{"file" => %Plug.Upload{} = upload} = body) do
    case File.read(upload.path) do
      {:ok, buffer} ->
        {:ok, upload.filename, buffer,
         body
         |> Map.put("filename", upload.filename)
         |> Map.put("mimeType", body["mimeType"] || upload.content_type)}

      {:error, _} ->
        {:error, "Gagal membaca file upload"}
    end
  end

  defp extract_upload(body) do
    body =
      Anticeil.Features.Media.Presentation.Validators.MediaUploadValidator.validate_upload(body)

    filename = body["filename"]
    base64 = body["base64"]

    if filename in [nil, ""] or base64 in [nil, ""] do
      {:error, "filename dan base64 wajib diisi"}
    else
      pure_base64 =
        if String.contains?(base64, ","),
          do: base64 |> String.split(",") |> List.last(),
          else: base64

      case decode_base64(pure_base64) do
        {:ok, buffer} -> {:ok, filename, buffer, body}
        {:error, _} -> {:error, "base64 tidak valid"}
      end
    end
  end

  defp store_uploaded_buffer(conn, auth_user_id, filename, buffer, body) do
    case UploadType.inspect_upload(buffer, body["mimeType"], filename) do
      {:error, rejection} ->
        conn
        |> put_status(rejection.status)
        |> json(%{error: rejection.error, message: rejection.message})

      {:ok, type_info} ->
        store_upload(conn, auth_user_id, filename, buffer, body, type_info)
    end
  end

  defp store_upload(conn, auth_user_id, filename, buffer, body, type_info) do
    colony_id = body["colonyId"]
    effective_plan = Plans.get_effective_user_plan(auth_user_id)

    colony_boost_tier =
      if colony_id not in [nil, "", "anticeil"] do
        case Db.query(
               "SELECT boost_tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
               [colony_id]
             ) do
          {:ok, [row | _]} -> to_int(row["boost_tier"])
          _ -> 0
        end
      else
        0
      end

    max_allowed = Plans.get_max_upload_bytes_for_plan(effective_plan, colony_boost_tier)

    if byte_size(buffer) > max_allowed do
      limit_mb = round(max_allowed / (1024 * 1024))

      conn
      |> put_status(413)
      |> json(%{
        error: "FILE_TOO_LARGE",
        maxBytes: max_allowed,
        message:
          "Ukuran file melebihi batas paket Anda (#{limit_mb}MB). Upgrade ke Nectar/Royal atau Boost Colony untuk batas lebih besar."
      })
    else
      clean_name =
        filename
        |> String.replace(~r/[^a-zA-Z0-9._-]/, "_")
        |> String.replace(~r/^\.+/, "")

      clean_name = if clean_name == "", do: "file.bin", else: clean_name

      base_key =
        "community/media/#{System.system_time(:millisecond)}_#{random_base36(6)}_#{clean_name}"

      prefix = Env.s3_key_prefix()
      s3_key = if prefix != "", do: "#{prefix}/#{base_key}", else: base_key
      req_origin = resolve_request_origin(conn)

      mime_type =
        if body["mimeType"] in [nil, ""], do: type_info.detected_mime, else: body["mimeType"]

      {url, _} = store_object(s3_key, buffer, mime_type, req_origin)

      retention_meta =
        if body["scope"] in ["personal", "colony"] do
          resolved_scope =
            if body["scope"] == "colony" and colony_id not in [nil, "", "anticeil"],
              do: "colony",
              else: "personal"

          try do
            case Attachments.register_media_retention(%{
                   s3Key: s3_key,
                   scope: resolved_scope,
                   ownerId: if(auth_user_id != "default-user", do: auth_user_id, else: nil),
                   colonyId: if(resolved_scope == "colony", do: colony_id, else: nil),
                   channelId: body["channelId"],
                   messageId: body["messageId"],
                   mimeType: mime_type,
                   sizeBytes: byte_size(buffer)
                 }) do
              %{} = record ->
                %{
                  retentionPaused: record["retentionPaused"],
                  expiresAt: record["expiresAt"]
                }

              _ ->
                %{}
            end
          rescue
            _ -> %{}
          end
        else
          %{}
        end

      json(
        conn,
        Map.merge(
          %{
            url: url,
            s3Key: s3_key,
            filename: filename,
            size: byte_size(buffer),
            uploadedAt: Time.now_iso(),
            detectedMime: type_info.detected_mime,
            mimeMatchesDeclared: type_info.matches_declared
          },
          retention_meta
        )
      )
    end
  end

  defp store_object(s3_key, buffer, mime_type, req_origin) do
    s3_url =
      if Storage.is_s3_configured?() do
        case Storage.sign_and_send_s3(
               "PUT",
               s3_key,
               buffer,
               mime_type || "application/octet-stream"
             ) do
          %{ok: true} ->
            custom_cdn = Env.s3_public_url()

            if custom_cdn != "" do
              "#{custom_cdn}/#{s3_key}"
            else
              "#{req_origin}/api/v1/community/media/#{URI.encode_www_form(s3_key)}"
            end

          _ ->
            nil
        end
      end

    case s3_url do
      nil ->
        local_path = Storage.get_media_cache_path(s3_key)
        File.mkdir_p!(Path.dirname(local_path))
        File.write!(local_path, buffer)
        {"#{req_origin}/api/v1/community/media/#{URI.encode_www_form(s3_key)}", :local}

      url ->
        {url, :s3}
    end
  end

  def media(conn, %{"s3Key" => encoded_key}) do
    decoded_key =
      try do
        URI.decode(encoded_key)
      rescue
        _ -> nil
      end

    cond do
      decoded_key in [nil, ""] ->
        conn |> put_status(400) |> json(%{error: "Invalid media key"})

      String.contains?(decoded_key, <<0>>) or
          Enum.any?(String.split(decoded_key, ~r{[/\\]}), &(&1 in ["..", "."])) ->
        conn |> put_status(400) |> json(%{error: "Invalid media key"})

      true ->
        serve_media(conn, decoded_key)
    end
  end

  defp serve_media(conn, decoded_key) do
    retention_info = Attachments.get_media_retention_info(decoded_key)

    if retention_info && retention_info.deletedAt do
      conn
      |> put_status(410)
      |> json(%{
        error: "MEDIA_EXPIRED",
        message:
          "Media telah kedaluwarsa dan dihapus dari server setelah masa retensi 3 bulan berakhir.",
        expiredAt: retention_info.expiredAt || retention_info.deletedAt
      })
    else
      case serve_thumbnail(conn, decoded_key) do
        {:served, conn} ->
          conn

        :skip ->
          buffer =
            fetch_s3_object(decoded_key) || fetch_local_object(decoded_key)

          if buffer do
            ext = decoded_key |> String.split(".") |> List.last() |> String.downcase()
            content_type = Map.get(@mime_map, ext, "application/octet-stream")
            must_download = ext in ["svg", "html", "htm", "xml"]

            conn =
              conn
              |> put_resp_header("content-type", content_type)
              |> put_resp_header("x-content-type-options", "nosniff")
              |> put_resp_header("content-security-policy", "default-src 'none'; sandbox")
              |> put_resp_header("cache-control", "public, max-age=31536000, immutable")

            conn =
              if must_download do
                put_resp_header(conn, "content-disposition", ~s(attachment; filename="media.#{ext}"))
              else
                conn
              end

            send_resp(conn, 200, buffer)
          else
            conn |> put_status(404) |> json(%{error: "File not found in storage"})
          end
      end
    end
  end

  defp serve_thumbnail(conn, decoded_key) do
    dimension = requested_thumb_dimension(conn)
    ext = decoded_key |> String.split(".") |> List.last() |> String.downcase()

    if dimension == nil or ext not in @thumb_source_exts do
      :skip
    else
      case read_cached_thumbnail(decoded_key) do
        {buffer, mime} -> {:served, send_thumbnail(conn, buffer, mime)}
        nil -> generate_and_serve_thumbnail(conn, decoded_key, dimension)
      end
    end
  end

  defp generate_and_serve_thumbnail(conn, decoded_key, dimension) do
    with buffer when is_binary(buffer) <-
           fetch_s3_object(decoded_key) || fetch_local_object(decoded_key),
         {:ok, result} <-
           Anticeil.Shared.Compute.RustBridge.compute(
             "media.make_thumbnail",
             %{"bytes" => Base.encode64(buffer), "maxDimension" => dimension},
             timeout: 20_000
           ),
         bytes when is_list(bytes) <- result["thumbnailBytes"],
         mime when is_binary(mime) <- result["mime"] do
      thumb = :erlang.list_to_binary(bytes)
      write_cached_thumbnail(decoded_key, thumb, mime)
      {:served, send_thumbnail(conn, thumb, mime)}
    else
      _ -> :skip
    end
  end

  defp send_thumbnail(conn, buffer, mime) do
    conn
    |> put_resp_header("content-type", mime)
    |> put_resp_header("x-content-type-options", "nosniff")
    |> put_resp_header("cache-control", "public, max-age=31536000, immutable")
    |> send_resp(200, buffer)
  end

  defp requested_thumb_dimension(conn) do
    raw = to_string(conn.query_params["thumb"] || "")

    cond do
      raw in ["", "0", "false"] -> nil
      raw in ["1", "true"] -> @default_thumb_dimension
      true ->
        case Integer.parse(raw) do
          {value, _} when value > 0 -> min(value, @max_thumb_dimension)
          _ -> nil
        end
    end
  end

  defp thumbnail_cache_path(decoded_key, ext),
    do: Storage.get_media_cache_path("#{decoded_key}.thumb.#{ext}")

  defp read_cached_thumbnail(decoded_key) do
    Enum.find_value([{"jpg", "image/jpeg"}, {"png", "image/png"}], fn {ext, mime} ->
      path = thumbnail_cache_path(decoded_key, ext)

      if path && File.exists?(path) do
        case File.read(path) do
          {:ok, buffer} -> {buffer, mime}
          _ -> nil
        end
      end
    end)
  end

  defp write_cached_thumbnail(decoded_key, buffer, mime) do
    ext = if mime == "image/png", do: "png", else: "jpg"

    case thumbnail_cache_path(decoded_key, ext) do
      nil ->
        :ok

      path ->
        File.mkdir_p!(Path.dirname(path))
        File.write!(path, buffer)
    end
  rescue
    _ -> :ok
  end

  defp fetch_s3_object(key) do
    if Storage.is_s3_configured?() do
      case Storage.sign_and_send_s3("GET", key) do
        %{ok: true, body: body} when is_binary(body) -> body
        _ -> nil
      end
    end
  end

  defp fetch_local_object(key) do
    local_path = Storage.get_media_cache_path(key)

    if local_path && File.exists?(local_path) do
      File.read!(local_path)
    end
  end

  defp resolve_request_origin(conn) do
    hdr_origin =
      (List.first(get_req_header(conn, "origin")) || "")
      |> to_string()
      |> String.trim()
      |> String.replace(~r/\/+$/, "")

    forwarded_host =
      case List.first(get_req_header(conn, "x-forwarded-host")) do
        nil ->
          ""

        host ->
          proto =
            if List.first(get_req_header(conn, "x-forwarded-proto")) == "http",
              do: "http",
              else: "https"

          "#{proto}://#{host |> String.split(",") |> List.first() |> String.trim()}"
      end

    cond do
      hdr_origin != "" and Env.is_allowed_origin(hdr_origin) -> hdr_origin
      forwarded_host != "" and Env.is_allowed_origin(forwarded_host) -> forwarded_host
      true -> Env.frontend_url()
    end
  end

  defp decode_base64(value) do
    case Base.decode64(value) do
      {:ok, decoded} ->
        {:ok, decoded}

      :error ->
        case Base.decode64(value, padding: false) do
          {:ok, decoded} ->
            {:ok, decoded}

          :error ->
            case Base.url_decode64(value) do
              {:ok, decoded} -> {:ok, decoded}
              :error -> {:error, :invalid}
            end
        end
    end
  end

  defp random_base36(length) do
    alphabet = ~c"0123456789abcdefghijklmnopqrstuvwxyz"

    for _ <- 1..length, into: "" do
      <<Enum.at(alphabet, :rand.uniform(length(alphabet)) - 1)>>
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value),
    do:
      (case Integer.parse(value) do
         {int, _} -> int
         :error -> 0
       end)

  defp to_int(%Decimal{} = value), do: Decimal.to_integer(value)
  defp to_int(_), do: 0
end
