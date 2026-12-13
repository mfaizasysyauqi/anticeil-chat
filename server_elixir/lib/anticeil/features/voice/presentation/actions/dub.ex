defmodule Anticeil.Features.Voice.Presentation.Actions.Dub do
  alias Anticeil.Features.Voice.Presentation.Actions.Support

  def dub_state(conn, params) do
    Support.with_user(conn, fn user_id, conn ->
      channel_id = params["channelId"]

      prefs =
        Anticeil.Core.Kv.get(
          "atlas_live_dub_prefs_#{user_id}",
          Anticeil.Features.Voice.Types.default_dub_prefs()
        )

      prefs = if is_map(prefs), do: prefs, else: %{}
      history = Anticeil.Features.Voice.Data.list_dub_entries(user_id, channel_id)

      Phoenix.Controller.json(conn, %{
        preferences:
          Anticeil.Features.Voice.Usecases.with_defaults(
            Anticeil.Features.Voice.Types.default_dub_prefs(),
            prefs
          ),
        history: history
      })
    end)
  end

  def dub_update_preferences(conn, body) do
    Support.with_user(conn, fn user_id, conn ->
      existing =
        Anticeil.Core.Kv.get(
          "atlas_live_dub_prefs_#{user_id}",
          Anticeil.Features.Voice.Types.default_dub_prefs()
        )

      next =
        Anticeil.Features.Voice.Usecases.merge_dub_preferences(existing: existing, patch: body)

      Anticeil.Core.Kv.set("atlas_live_dub_prefs_#{user_id}", next)
      Phoenix.Controller.json(conn, next)
    end)
  end

  def dub_translate(conn, body) do
    Support.with_user(conn, fn user_id, conn ->
      source_text = body["text"] |> to_string() |> String.trim()

      cond do
        source_text == "" ->
          conn
          |> Plug.Conn.put_status(400)
          |> Phoenix.Controller.json(%{
            error: "EMPTY_TEXT",
            message: "Teks yang ingin diterjemahkan tidak boleh kosong."
          })

        String.length(source_text) > 4000 ->
          conn
          |> Plug.Conn.put_status(400)
          |> Phoenix.Controller.json(%{
            error: "TEXT_TOO_LONG",
            message: "Teks maksimal 4.000 karakter."
          })

        true ->
          do_dub_translate(conn, user_id, body, source_text)
      end
    end)
  end

  defp do_dub_translate(conn, user_id, body, source_text) do
    source_lang = (body["sourceLang"] || "id") |> to_string() |> String.trim()
    target_lang = (body["targetLang"] || "en") |> to_string() |> String.trim()
    channel_id = (body["channelId"] || "standalone") |> to_string() |> String.trim()
    channel_id = if channel_id == "", do: "standalone", else: channel_id

    src_label = Map.get(Anticeil.Features.Voice.Types.lang_labels(), source_lang, source_lang)
    tgt_label = Map.get(Anticeil.Features.Voice.Types.lang_labels(), target_lang, target_lang)

    try do
      translated_text =
        if source_lang == target_lang do
          source_text
        else
          Anticeil.Features.Voice.Ai.Llm.call_server_llm(%{
            provider: body["provider"],
            model: body["model"],
            apiKey: body["apiKey"],
            baseUrl: body["baseUrl"],
            isCustomKey: body["isCustomKey"],
            systemPrompt:
              "You are a real-time speech translator. Output ONLY the natural translated text ready to be spoken aloud, with no quotes, notes, markdown, or explanations.",
            messages: [
              %{
                role: "user",
                content:
                  [
                    "Translate the following spoken text from #{src_label} to #{tgt_label}.",
                    "Return ONLY the natural translated sentence ready to be spoken aloud.",
                    "Text: #{source_text}"
                  ]
                  |> Enum.join("\n")
              }
            ],
            temperature: 0.2,
            maxTokens: 600
          })
        end

      entry = %{
        id: "dub_#{System.system_time(:millisecond)}_#{Support.random_hex(3)}",
        userId: user_id,
        channelId: channel_id,
        sourceLang: source_lang,
        targetLang: target_lang,
        sourceText: source_text,
        translatedText: translated_text |> String.replace(~r/^["']|["']$/, "") |> String.trim(),
        speakerName:
          if(body["speakerName"],
            do: body["speakerName"] |> to_string() |> String.trim(),
            else: nil
          ),
        ttsEngine: "browser",
        createdAt: Anticeil.Core.Time.now_iso()
      }

      Anticeil.Features.Voice.Data.insert_dub_entry(entry)

      Phoenix.Controller.json(conn, %{
        entry: entry,
        bcp47Target: Map.get(Anticeil.Features.Voice.Types.bcp47_map(), target_lang, target_lang)
      })
    rescue
      error -> Support.send_error_reply(conn, error, "Gagal menerjemahkan suara.")
    end
  end

  def dub_delete_entry(conn, %{"id" => id}) do
    Support.with_user(conn, fn user_id, conn ->
      Anticeil.Features.Voice.Data.remove_dub_entry(user_id, id)
      Phoenix.Controller.json(conn, %{success: true, id: id})
    end)
  end

  def dub_clear_entries(conn, params) do
    Support.with_user(conn, fn user_id, conn ->
      Anticeil.Features.Voice.Data.remove_dub_entry(user_id, nil, params["channelId"])
      Phoenix.Controller.json(conn, %{success: true})
    end)
  end
end
