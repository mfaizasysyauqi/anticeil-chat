defmodule AnticeilChatApi.Features.Community.Usecases.BuildEmbedAttachmentsAndText do
  def build(body) do
    body = if is_map(body), do: body, else: %{}

    raw_content =
      cond do
        is_binary(body["content"]) -> String.trim(body["content"])
        body["message"] not in [nil, ""] -> body["message"] |> to_string() |> String.trim()
        true -> ""
      end

    attachments = if is_list(body["attachments"]), do: body["attachments"], else: []
    embeds = if is_list(body["embeds"]), do: body["embeds"], else: []

    {attachments, embed_text_lines} =
      Enum.reduce(embeds, {attachments, []}, fn emb, {attachments, lines} ->
        if not is_map(emb), do: {attachments, lines}, else: build_embed(emb, attachments, lines)
      end)

    combined =
      cond do
        raw_content != "" and embed_text_lines != [] ->
          raw_content <> "\n\n" <> Enum.join(embed_text_lines, "\n")

        raw_content != "" ->
          raw_content

        true ->
          Enum.join(embed_text_lines, "\n")
      end

    %{content: combined, attachments: attachments}
  end

  defp build_embed(emb, attachments, lines) do
    attachment = %{
      "type" => "embed",
      "color" => emb["color"] || "#5865f2"
    }

    attachment =
      attachment
      |> maybe_put("title", emb["title"])
      |> maybe_put("description", emb["description"])
      |> maybe_put("url", emb["url"])
      |> maybe_put("fields", if(is_list(emb["fields"]), do: emb["fields"], else: nil))
      |> maybe_put("footer", emb["footer"])

    lines =
      lines
      |> then(&if(emb["title"], do: &1 ++ ["**#{emb["title"]}**"], else: &1))
      |> then(&if(emb["description"], do: &1 ++ [to_string(emb["description"])], else: &1))
      |> then(fn acc ->
        if is_list(emb["fields"]) do
          Enum.reduce(emb["fields"], acc, fn field, inner ->
            if is_map(field) and (field["name"] || field["value"]) do
              inner ++ ["• **#{field["name"] || ""}**: #{field["value"] || ""}"]
            else
              inner
            end
          end)
        else
          acc
        end
      end)

    {attachments ++ [attachment], lines}
  end

  defp maybe_put(map, _key, nil), do: map
  defp maybe_put(map, key, value), do: Map.put(map, key, value)
end
