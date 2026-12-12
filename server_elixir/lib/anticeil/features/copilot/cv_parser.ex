defmodule AnticeilChatApi.Features.Copilot.CvParser do
  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.{Kv, Time}

  @skill_tokens [
    "TypeScript",
    "JavaScript",
    "React",
    "Next.js",
    "Node.js",
    "PostgreSQL",
    "Python",
    "Go",
    "Rust",
    "Docker",
    "Kubernetes",
    "AWS",
    "GCP",
    "Tailwind",
    "Fastify",
    "GraphQL",
    "Redis",
    "WebRTC",
    "AI"
  ]

  def extract_raw_cv_text(params) do
    raw_text = params[:rawText]

    if raw_text && String.trim(to_string(raw_text)) != "" do
      clean_extracted_text(to_string(raw_text)) |> String.slice(0, 24_000)
    else
      case params[:fileBase64] do
        nil ->
          ""

        file_base64 ->
          base64_clean =
            file_base64
            |> to_string()
            |> String.replace(~r/^data:[^;]+;base64,/, "")
            |> String.trim()

          case Base.decode64(base64_clean) do
            {:ok, buffer} ->
              lower_name = (params[:fileName] || "") |> to_string() |> String.downcase()
              lower_mime = (params[:mimeType] || "") |> to_string() |> String.downcase()

              docx? =
                String.ends_with?(lower_name, ".docx") or
                  String.contains?(lower_mime, "wordprocessingml") or
                  (byte_size(buffer) >= 4 and
                     binary_part(buffer, 0, 4) == <<0x50, 0x4B, 0x03, 0x04>>)

              pdf? =
                String.ends_with?(lower_name, ".pdf") or String.contains?(lower_mime, "pdf") or
                  (byte_size(buffer) >= 5 and binary_part(buffer, 0, 5) == "%PDF-")

              cond do
                docx? ->
                  docx_text = extract_text_from_docx_buffer(buffer)

                  if String.length(docx_text) >= 20,
                    do: String.slice(docx_text, 0, 24_000),
                    else: plain_fallback(buffer, true)

                pdf? ->
                  pdf_text = extract_text_from_pdf_buffer(buffer)

                  if String.length(pdf_text) >= 20,
                    do: String.slice(pdf_text, 0, 24_000),
                    else: plain_fallback(buffer, false)

                true ->
                  plain_fallback(buffer, false)
              end

            :error ->
              ""
          end
      end
    end
  end

  defp plain_fallback(buffer, _is_docx) do
    buffer |> clean_extracted_text() |> String.slice(0, 24_000)
  end

  def clean_extracted_text(input) do
    input
    |> to_string()
    |> String.replace("\r\n", "\n")
    |> String.replace(~r/[^\n\t\x20-\x{10FFFF}]/u, " ")
    |> String.replace(~r/[ \t]{2,}/, " ")
    |> String.replace(~r/\n{3,}/, "\n\n")
    |> String.trim()
  end

  def extract_text_from_docx_buffer(buf) do
    scan_docx(buf, 0)
  end

  defp scan_docx(buf, offset) when offset + 30 < byte_size(buf) do
    sig = read_u32le(buf, offset)

    if sig != 0x04034B50 do
      case find_next_docx_sig(buf, offset + 1) do
        :nomatch -> ""
        next -> scan_docx(buf, next)
      end
    else
      compression_method = read_u16le(buf, offset + 8)
      compressed_size = read_u32le(buf, offset + 18)
      file_name_len = read_u16le(buf, offset + 26)
      extra_len = read_u16le(buf, offset + 28)
      name_start = offset + 30
      data_start = name_start + file_name_len + extra_len

      if name_start + file_name_len > byte_size(buf) or data_start > byte_size(buf) do
        ""
      else
        file_name = binary_part(buf, name_start, file_name_len)
        rest = byte_size(buf) - data_start

        data_end =
          if compressed_size > 0 do
            min(byte_size(buf), data_start + compressed_size)
          else
            case find_next_pk(buf, data_start) do
              :nomatch -> byte_size(buf)
              position -> position
            end
          end

        slice_end = if data_end > data_start, do: data_end, else: byte_size(buf)
        _ = rest

        if file_name == "word/document.xml" do
          compressed = binary_part(buf, data_start, slice_end - data_start)

          xml =
            case compression_method do
              0 -> compressed
              8 -> inflate_raw(compressed)
              _ -> ""
            end

          if xml != "" do
            text =
              xml
              |> String.replace(~r/<\/w:p>/i, "\n")
              |> String.replace(~r/<\/w:tr>/i, "\n")
              |> String.replace(~r/<w:tab[^>]*\/>/i, " ")
              |> String.replace(~r/<[^>]+>/, " ")
              |> String.replace("&amp;", "&")
              |> String.replace("&lt;", "<")
              |> String.replace("&gt;", ">")
              |> String.replace("&quot;", "\"")
              |> String.replace("&#39;", "'")

            clean_extracted_text(text)
          else
            ""
          end
        else
          scan_docx(buf, if(slice_end > offset, do: slice_end, else: offset + 4))
        end
      end
    end
  end

  defp scan_docx(_buf, _offset), do: ""

  defp find_next_docx_sig(buf, from) do
    case find_next_pk(buf, from) do
      :nomatch -> :nomatch
      position -> position
    end
  end

  defp find_next_pk(buf, from) when from < byte_size(buf) do
    search = binary_part(buf, from, byte_size(buf) - from)

    case :binary.match(search, <<0x50, 0x4B, 0x03, 0x04>>) do
      {position, _} ->
        from + position

      :nomatch ->
        case :binary.match(search, <<0x50, 0x4B>>) do
          {position, _} -> from + position
          :nomatch -> :nomatch
        end
    end
  end

  defp find_next_pk(_buf, _from), do: :nomatch

  def extract_text_from_pdf_buffer(buf) do
    collected = scan_pdf_streams(buf, 0, [])
    collected = if collected == [], do: extract_text_operators(buf), else: collected
    clean_extracted_text(Enum.join(collected, " "))
  end

  defp scan_pdf_streams(buf, cursor, collected) when cursor < byte_size(buf) do
    rest = binary_part(buf, cursor, byte_size(buf) - cursor)

    case :binary.match(rest, "stream") do
      :nomatch ->
        collected

      {s_rel, _} ->
        s_idx = cursor + s_rel
        data_start = s_idx + 6

        data_start =
          cond do
            data_start + 1 < byte_size(buf) and binary_part(buf, data_start, 2) == "\r\n" ->
              data_start + 2

            data_start < byte_size(buf) and binary_part(buf, data_start, 1) == "\n" ->
              data_start + 1

            true ->
              data_start
          end

        tail = binary_part(buf, data_start, byte_size(buf) - data_start)

        case :binary.match(tail, "endstream") do
          :nomatch ->
            collected

          {e_rel, _} ->
            e_idx = data_start + e_rel
            raw_slice = binary_part(buf, data_start, e_idx - data_start)
            window_start = max(0, s_idx - 240)
            header_window = binary_part(buf, window_start, s_idx - window_start)

            content =
              if Regex.match?(~r/FlateDecode/i, header_window) do
                case inflate_zlib(raw_slice) do
                  "" -> inflate_raw(raw_slice)
                  inflated -> inflated
                end
              else
                raw_slice
              end

            collected =
              if content != "" and
                   (String.contains?(content, "Tj") or String.contains?(content, "TJ")) do
                collected ++ extract_text_operators(content)
              else
                collected
              end

            scan_pdf_streams(buf, e_idx + 9, collected)
        end
    end
  end

  defp scan_pdf_streams(_buf, _cursor, collected), do: collected

  def extract_text_operators(chunk) do
    tj_parts =
      ~r/\((?:\\.|[^\\()])*\)\s*Tj/
      |> Regex.scan(chunk)
      |> Enum.map(fn [full] ->
        inner = String.slice(full, 1, last_index_of(full, ")") - 1)
        inner |> decode_pdf_literal_string() |> String.trim()
      end)
      |> Enum.reject(&(&1 == ""))

    tj_array_parts =
      ~r/\[((?:\((?:\\.|[^\\()])*\)|[^\]])*)\]\s*TJ/
      |> Regex.scan(chunk, capture: :all_but_first)
      |> Enum.map(fn [group] ->
        ~r/\((?:\\.|[^\\()])*\)/
        |> Regex.scan(group)
        |> Enum.map(fn [str] ->
          str |> String.slice(1, String.length(str) - 2) |> decode_pdf_literal_string()
        end)
        |> Enum.join("")
        |> String.trim()
      end)
      |> Enum.reject(&(&1 == ""))

    tj_parts ++ tj_array_parts
  end

  def decode_pdf_literal_string(raw) do
    raw
    |> String.replace("\\n", "\n")
    |> String.replace("\\r", "\r")
    |> String.replace("\\t", "\t")
    |> String.replace("\\(", "(")
    |> String.replace("\\)", ")")
    |> String.replace("\\\\", "\\")
    |> then(fn text ->
      Regex.replace(~r/\\([0-7]{1,3})/, text, fn _, oct ->
        oct |> String.to_integer(8) |> then(&<<&1>>)
      end)
    end)
  end

  def build_heuristic_cv_summary(text, file_name \\ nil) do
    lines =
      text
      |> String.split("\n")
      |> Enum.map(&String.trim/1)
      |> Enum.filter(&(String.length(&1) > 2))

    headline = (List.first(lines) || "Candidate Profile") |> String.slice(0, 120)

    metric_matches =
      ~r/\b\d+(?:\.\d+)?\s*(?:%|x|k|M|ms|s|users|req\/s|Rp|\$|years?|tahun)\b/i
      |> Regex.scan(text)
      |> Enum.map(&List.first/1)
      |> Enum.uniq()
      |> Enum.take(6)

    lower_text = String.downcase(text)

    skills =
      Enum.filter(@skill_tokens, fn skill ->
        String.contains?(lower_text, String.downcase(skill))
      end)

    summary_text = lines |> Enum.take(12) |> Enum.join(" | ") |> String.slice(0, 880)

    %{
      "headline" => headline,
      "skills" => if(skills == [], do: ["Problem Solving", "Product Delivery"], else: skills),
      "roles" => lines |> Enum.slice(1, 3) |> Enum.map(&String.slice(&1, 0, 100)),
      "projects" =>
        lines
        |> Enum.filter(&Regex.match?(~r/built|led|ship|develop|membangun|project|aplikasi/i, &1))
        |> Enum.take(4)
        |> Enum.map(&String.slice(&1, 0, 120)),
      "metrics" => metric_matches,
      "summaryText" => summary_text,
      "rawExcerpt" => String.slice(text, 0, 1500),
      "fileName" => file_name,
      "updatedAt" => Time.now_iso()
    }
  end

  def parse_and_cache_user_cv(user_id, params) do
    extracted = extract_raw_cv_text(params)

    if extracted == "" or String.replace(extracted, ~r/[^a-zA-Z0-9]/, "") |> String.length() < 15 do
      raise "Tidak ada teks yang dapat diekstrak dari file CV (pastikan PDF bukan scan gambar, atau tempel ringkasan CV sebagai teks)."
    end

    parsed = parse_with_groq(extracted, params)
    final_summary = parsed || build_heuristic_cv_summary(extracted, params[:fileName])
    Kv.set("copilot_cv_profile_#{user_id}", final_summary)
    final_summary
  end

  defp parse_with_groq(extracted, params) do
    groq_key = Env.groq_api_key()

    if groq_key == "" do
      nil
    else
      response =
        Req.post("https://api.groq.com/openai/v1/chat/completions",
          json: %{
            model: "llama-3.3-70b-versatile",
            temperature: 0.15,
            max_tokens: 450,
            response_format: %{type: "json_object"},
            messages: [
              %{
                role: "system",
                content:
                  "Extract a compact JSON summary from this resume for low-latency interview copilot prompting. Return strictly JSON with keys: headline (string), skills (string[] max 10), roles (string[] max 5), projects (string[] max 5), metrics (string[] max 6), summaryText (concise dense string <= 750 chars)."
              },
              %{
                role: "user",
                content:
                  "Target role: #{params[:roleHint] || "General"}\n\nResume text:\n#{String.slice(extracted, 0, 9000)}"
              }
            ]
          },
          headers: [{"authorization", "Bearer #{groq_key}"}],
          receive_timeout: 8_000,
          retry: false
        )

      case response do
        {:ok, %{status: status, body: data}} when status < 400 ->
          content =
            if is_map(data),
              do: get_in(data, ["choices", Access.at(0), "message", "content"]),
              else: nil

          case content && Jason.decode(content) do
            {:ok, obj} when is_map(obj) ->
              if is_binary(obj["summaryText"]) do
                %{
                  "headline" =>
                    String.slice(to_string(obj["headline"] || ""), 0, 140)
                    |> then(&if(&1 == "", do: "Candidate Profile", else: &1)),
                  "skills" => string_list(obj["skills"], 10),
                  "roles" => string_list(obj["roles"], 5),
                  "projects" => string_list(obj["projects"], 5),
                  "metrics" => string_list(obj["metrics"], 6),
                  "summaryText" => String.slice(obj["summaryText"], 0, 900),
                  "rawExcerpt" => String.slice(extracted, 0, 1500),
                  "fileName" => params[:fileName],
                  "updatedAt" => Time.now_iso()
                }
              end

            _ ->
              nil
          end

        _ ->
          nil
      end
    end
  end

  def get_cached_user_cv(user_id) do
    Kv.get("copilot_cv_profile_#{user_id}", nil)
  end

  defp string_list(value, limit) when is_list(value) do
    value |> Enum.map(&to_string/1) |> Enum.take(limit)
  end

  defp string_list(_, _), do: []

  defp read_u32le(buf, offset),
    do: buf |> binary_part(offset, 4) |> :binary.decode_unsigned(:little)

  defp read_u16le(buf, offset),
    do: buf |> binary_part(offset, 2) |> :binary.decode_unsigned(:little)

  defp inflate_raw(data) do
    z = :zlib.open()

    try do
      :ok = :zlib.inflateInit(z, -15)
      out = :zlib.inflate(z, data) |> IO.iodata_to_binary()
      :zlib.inflateEnd(z)
      out
    rescue
      _ -> ""
    after
      :zlib.close(z)
    end
  end

  defp inflate_zlib(data) do
    :zlib.uncompress(data)
  rescue
    _ -> ""
  end

  defp last_index_of(string, char) do
    case :binary.matches(string, char) do
      [] -> String.length(string)
      matches -> matches |> List.last() |> elem(0)
    end
  end
end
