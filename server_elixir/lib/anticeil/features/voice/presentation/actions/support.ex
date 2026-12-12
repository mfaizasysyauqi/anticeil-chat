defmodule Anticeil.Features.Voice.Presentation.Actions.Support do
  def with_user(conn, fun) do
    case AnticeilWeb.Helpers.require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  def send_error_reply(conn, %Anticeil.Features.Voice.HttpUpstreamError{} = error, _fallback) do
    conn
    |> Plug.Conn.put_status(error.status_code)
    |> Phoenix.Controller.json(%{error: error.code, message: error.message})
  end

  def send_error_reply(conn, error, fallback) do
    message = Exception.message(error)

    conn
    |> Plug.Conn.put_status(500)
    |> Phoenix.Controller.json(%{
      error: "INTERNAL_ERROR",
      message: if(message == "", do: fallback, else: message)
    })
  end

  def ensure_transcriptions_path(base) do
    if String.ends_with?(base, "/audio/transcriptions"),
      do: base,
      else: "#{base}/audio/transcriptions"
  end

  def pick_key(client_key, server_key) do
    if client_key != "", do: client_key, else: server_key
  end

  def build_multipart(fields) do
    boundary = "----anticeil" <> Base.encode16(:crypto.strong_rand_bytes(8), case: :lower)

    parts =
      Enum.map(fields, fn
        {:file, name, filename, content_type, data} ->
          "--#{boundary}\r\nContent-Disposition: form-data; name=\"#{name}\"; filename=\"#{filename}\"\r\nContent-Type: #{content_type}\r\n\r\n#{data}\r\n"

        {name, value} ->
          "--#{boundary}\r\nContent-Disposition: form-data; name=\"#{name}\"\r\n\r\n#{value}\r\n"
      end)

    {Enum.join(parts) <> "--#{boundary}--\r\n", "multipart/form-data; boundary=#{boundary}"}
  end

  def decode_base64(value) do
    case Base.decode64(value) do
      {:ok, decoded} ->
        {:ok, decoded}

      :error ->
        case Base.decode64(value, padding: false) do
          {:ok, decoded} -> {:ok, decoded}
          :error -> Base.url_decode64(value)
        end
    end
  end

  def decode_json(body) when is_binary(body) do
    case Jason.decode(body) do
      {:ok, decoded} -> decoded
      _ -> %{}
    end
  end

  def decode_json(body) when is_map(body), do: body
  def decode_json(_), do: %{}

  def random_hex(bytes) do
    :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
  end
end
