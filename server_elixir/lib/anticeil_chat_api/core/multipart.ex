defmodule AnticeilChatApi.Core.Multipart do
  def build(fields) do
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
end
