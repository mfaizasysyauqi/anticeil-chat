defmodule AnticeilChatApiWeb.VoiceController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Config.Env
  alias AnticeilChatApi.Core.{Kv, Time}
  alias AnticeilChatApi.Features.Community.Moderation.{Members, Messages}
  alias AnticeilChatApi.Features.Voice.{Data, HttpUpstreamError, Livekit, Types, Usecases}
  alias AnticeilChatApi.Features.Voice.Ai.{Endpoint, Llm, Providers, Tts}

  def capabilities(conn, _params) do
    json(conn, %{
      groqSttConfigured: Env.groq_api_key() != "",
      openaiSttConfigured: Env.openai_api_key() != "",
      serverLlmConfigured: Providers.get_server_fallback_ai_target() != nil,
      elevenLabsConfigured: Env.elevenlabs_api_key() != ""
    })
  end

  def transcribe(conn, body) do
    with_user(conn, fn _user_id, conn ->
      raw_base64 = body["audioBase64"] |> to_string() |> String.trim()

      if raw_base64 == "" do
        conn
        |> put_status(400)
        |> json(%{error: "AUDIO_EMPTY", message: "Data audio tidak ditemukan."})
      else
        pure_base64 =
          if String.contains?(raw_base64, ","),
            do: raw_base64 |> String.split(",") |> List.last(),
            else: raw_base64

        case decode_base64(pure_base64) do
          {:ok, audio} when byte_size(audio) < 100 ->
            conn
            |> put_status(400)
            |> json(%{error: "AUDIO_TOO_SHORT", message: "Rekaman suara terlalu singkat."})

          {:ok, audio} when byte_size(audio) > 25 * 1024 * 1024 ->
            conn
            |> put_status(413)
            |> json(%{error: "AUDIO_TOO_LARGE", message: "Ukuran audio melebihi batas 25MB."})

          {:ok, audio} ->
            do_transcribe(conn, body, audio)

          :error ->
            conn
            |> put_status(400)
            |> json(%{error: "AUDIO_EMPTY", message: "Data audio tidak ditemukan."})
        end
      end
    end)
  end

  defp do_transcribe(conn, body, audio) do
    provider = body["provider"] |> to_string() |> String.trim() |> String.downcase()
    client_key = body["apiKey"] |> to_string() |> String.trim()

    target =
      cond do
        provider == "openai" and (client_key != "" or Env.openai_api_key() != "") ->
          safe_base =
            Endpoint.resolve_safe_ai_endpoint_base(
              body["baseUrl"],
              Providers.openai_chat_base(),
              client_key == ""
            )

          %{
            endpoint: ensure_transcriptions_path(safe_base),
            key: pick_key(client_key, Env.openai_api_key()),
            model: "whisper-1"
          }

        provider == "groq" and (client_key != "" or Env.groq_api_key() != "") ->
          safe_base =
            Endpoint.resolve_safe_ai_endpoint_base(
              body["baseUrl"],
              Providers.groq_chat_base(),
              client_key == ""
            )

          %{
            endpoint: ensure_transcriptions_path(safe_base),
            key: pick_key(client_key, Env.groq_api_key()),
            model: "whisper-large-v3-turbo"
          }

        Env.groq_api_key() != "" ->
          %{
            endpoint: Providers.groq_chat_base() <> "/audio/transcriptions",
            key: Env.groq_api_key(),
            model: "whisper-large-v3-turbo"
          }

        Env.openai_api_key() != "" ->
          %{
            endpoint: Providers.openai_chat_base() <> "/audio/transcriptions",
            key: Env.openai_api_key(),
            model: "whisper-1"
          }

        true ->
          nil
      end

    if is_nil(target) do
      conn
      |> put_status(400)
      |> json(%{
        error: "STT_KEY_MISSING",
        message: "API Key Groq atau OpenAI belum tersedia untuk transkripsi suara Whisper."
      })
    else
      mime = body["mimeType"] |> to_string() |> String.split(";") |> List.first() |> String.trim()
      mime = if mime == "", do: "audio/webm", else: mime

      ext =
        cond do
          String.contains?(mime, "mp4") or String.contains?(mime, "m4a") -> "m4a"
          String.contains?(mime, "ogg") -> "ogg"
          String.contains?(mime, "wav") -> "wav"
          String.contains?(mime, "mpeg") -> "mp3"
          true -> "webm"
        end

      filename = body["fileName"] || "audio-#{System.system_time(:millisecond)}.#{ext}"

      fields =
        [
          {:file, "file", filename, mime, audio},
          {"model", target.model},
          {"response_format", "json"}
        ]
        |> then(fn fields ->
          language = body["language"] |> to_string() |> String.trim()

          if Regex.match?(~r/^[a-z]{2}$/i, language) do
            fields ++ [{"language", String.downcase(language)}]
          else
            fields
          end
        end)

      {multipart_body, content_type} = build_multipart(fields)

      case Req.post(target.endpoint,
             body: multipart_body,
             headers: [{"authorization", "Bearer #{target.key}"}, {"content-type", content_type}],
             decode_body: false,
             receive_timeout: 120_000,
             retry: false
           ) do
        {:ok, %Req.Response{status: status, body: response_body}} ->
          data = decode_json(response_body)

          if status >= 400 do
            mapped_status = if status in 400..499, do: status, else: 502

            conn
            |> put_status(mapped_status)
            |> json(%{
              error: "WHISPER_UPSTREAM_ERROR",
              message: get_in(data, ["error", "message"]) || "Whisper API error (HTTP #{status})"
            })
          else
            json(conn, %{text: String.trim(to_string(data["text"] || "")), model: target.model})
          end

        {:error, error} ->
          send_error_reply(conn, error, "Gagal memproses transkripsi audio.")
      end
    end
  end

  def tts(conn, body) do
    with_user(conn, fn _user_id, conn ->
      try do
        result =
          Tts.synthesize_tts_audio(%{
            text: body["text"] |> to_string(),
            engine: body["engine"] |> to_string() |> then(&if(&1 == "", do: "openai", else: &1)),
            apiKey: body["apiKey"],
            elevenLabsKey: body["elevenLabsKey"],
            voiceId: body["voiceId"]
          })

        json(conn, result)
      rescue
        error -> send_error_reply(conn, error, "Gagal menghasilkan audio TTS.")
      end
    end)
  end

  def dub_state(conn, params) do
    with_user(conn, fn user_id, conn ->
      channel_id = params["channelId"]

      prefs = Kv.get("atlas_live_dub_prefs_#{user_id}", Types.default_dub_prefs())
      prefs = if is_map(prefs), do: prefs, else: %{}
      history = Data.list_dub_entries(user_id, channel_id)

      json(conn, %{
        preferences: Usecases.with_defaults(Types.default_dub_prefs(), prefs),
        history: history
      })
    end)
  end

  def dub_update_preferences(conn, body) do
    with_user(conn, fn user_id, conn ->
      existing = Kv.get("atlas_live_dub_prefs_#{user_id}", Types.default_dub_prefs())
      next = Usecases.merge_dub_preferences(existing: existing, patch: body)
      Kv.set("atlas_live_dub_prefs_#{user_id}", next)
      json(conn, next)
    end)
  end

  def dub_translate(conn, body) do
    with_user(conn, fn user_id, conn ->
      source_text = body["text"] |> to_string() |> String.trim()

      cond do
        source_text == "" ->
          conn
          |> put_status(400)
          |> json(%{
            error: "EMPTY_TEXT",
            message: "Teks yang ingin diterjemahkan tidak boleh kosong."
          })

        String.length(source_text) > 4000 ->
          conn
          |> put_status(400)
          |> json(%{error: "TEXT_TOO_LONG", message: "Teks maksimal 4.000 karakter."})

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

    tts_engine =
      if body["ttsEngine"] in ["openai", "elevenlabs"], do: body["ttsEngine"], else: "browser"

    src_label = Map.get(Types.lang_labels(), source_lang, source_lang)
    tgt_label = Map.get(Types.lang_labels(), target_lang, target_lang)

    try do
      translated_text =
        if source_lang == target_lang do
          source_text
        else
          Llm.call_server_llm(%{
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
        id: "dub_#{System.system_time(:millisecond)}_#{random_hex(3)}",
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
        ttsEngine: tts_engine,
        createdAt: Time.now_iso()
      }

      Data.insert_dub_entry(entry)

      {audio_base64, audio_mime, tts_warning} =
        if body["generateAudio"] and tts_engine in ["openai", "elevenlabs"] do
          try do
            tts =
              Tts.synthesize_tts_audio(%{
                text: entry.translatedText,
                engine: tts_engine,
                apiKey: if(body["provider"] == "openai", do: body["apiKey"], else: nil),
                elevenLabsKey: body["elevenLabsKey"]
              })

            {tts.audioBase64, tts.mimeType, nil}
          rescue
            error ->
              {nil, nil, Exception.message(error)}
          end
        else
          {nil, nil, nil}
        end

      response =
        %{
          entry: entry,
          bcp47Target: Map.get(Types.bcp47_map(), target_lang, target_lang)
        }
        |> then(fn map ->
          if audio_base64,
            do: Map.merge(map, %{audioBase64: audio_base64, audioMimeType: audio_mime}),
            else: map
        end)
        |> then(fn map ->
          if tts_warning, do: Map.put(map, :ttsWarning, tts_warning), else: map
        end)

      json(conn, response)
    rescue
      error -> send_error_reply(conn, error, "Gagal menerjemahkan suara.")
    end
  end

  def dub_delete_entry(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      Data.remove_dub_entry(user_id, id)
      json(conn, %{success: true, id: id})
    end)
  end

  def dub_clear_entries(conn, params) do
    with_user(conn, fn user_id, conn ->
      Data.remove_dub_entry(user_id, nil, params["channelId"])
      json(conn, %{success: true})
    end)
  end

  def interview_state(conn, params) do
    with_user(conn, fn user_id, conn ->
      context = Kv.get("atlas_interview_context_#{user_id}", Types.default_interview_context())
      context = if is_map(context), do: context, else: %{}
      qa_list = Data.list_interview_entries(user_id, params["channelId"])

      json(conn, %{
        context: Usecases.with_defaults(Types.default_interview_context(), context),
        qaList: qa_list
      })
    end)
  end

  def interview_update_context(conn, body) do
    with_user(conn, fn user_id, conn ->
      existing = Kv.get("atlas_interview_context_#{user_id}", Types.default_interview_context())
      next = Usecases.merge_interview_context(existing: existing, patch: body)
      Kv.set("atlas_interview_context_#{user_id}", next)
      json(conn, next)
    end)
  end

  def interview_answer(conn, body) do
    with_user(conn, fn user_id, conn ->
      question = body["question"] |> to_string() |> String.trim()

      cond do
        question == "" ->
          conn
          |> put_status(400)
          |> json(%{error: "EMPTY_QUESTION", message: "Pertanyaan wawancara tidak boleh kosong."})

        String.length(question) > 4000 ->
          conn
          |> put_status(400)
          |> json(%{error: "QUESTION_TOO_LONG", message: "Pertanyaan maksimal 4.000 karakter."})

        true ->
          do_interview_answer(conn, user_id, body, question)
      end
    end)
  end

  defp do_interview_answer(conn, user_id, body, question) do
    speaker = if body["speaker"] == "Kandidat", do: "Kandidat", else: "Interviewer"
    role_title = body["roleTitle"] |> to_string() |> String.trim()
    candidate_bio = body["candidateBio"] |> to_string() |> String.trim()
    channel_id = (body["channelId"] || "standalone") |> to_string() |> String.trim()
    channel_id = if channel_id == "", do: "standalone", else: channel_id

    reply_lang =
      if body["speechLang"] == "en-US", do: "English", else: "Indonesian (Bahasa Indonesia)"

    history_context = Usecases.format_recent_interview_history(body["recentHistory"])

    prompt =
      Usecases.build_interview_prompt(
        replyLang: reply_lang,
        roleTitle: role_title,
        candidateBio: candidate_bio,
        historyContext: history_context,
        speaker: speaker,
        question: question
      )

    try do
      answer =
        Llm.call_server_llm(%{
          provider: body["provider"],
          model: body["model"],
          apiKey: body["apiKey"],
          baseUrl: body["baseUrl"],
          isCustomKey: body["isCustomKey"],
          systemPrompt:
            "You are Atlas Interview, an accurate, concise real-time interview copilot. Respond directly with well-structured talking points and a natural spoken answer draft without running tools.",
          messages: [%{role: "user", content: prompt}],
          temperature: 0.25,
          maxTokens: 1200
        })

      entry = %{
        id: "qa_#{System.system_time(:millisecond)}_#{random_hex(3)}",
        userId: user_id,
        channelId: channel_id,
        speaker: speaker,
        question: question,
        answer: answer,
        roleTitle: if(role_title == "", do: nil, else: role_title),
        createdAt: Time.now_iso()
      }

      Data.insert_interview_entry(entry)
      json(conn, %{entry: entry})
    rescue
      error -> send_error_reply(conn, error, "Gagal menghasilkan jawaban AI.")
    end
  end

  def interview_delete_entry(conn, %{"id" => id}) do
    with_user(conn, fn user_id, conn ->
      Data.remove_interview_entry(user_id, id)
      json(conn, %{success: true, id: id})
    end)
  end

  def interview_clear_entries(conn, params) do
    with_user(conn, fn user_id, conn ->
      Data.remove_interview_entry(user_id, nil, params["channelId"])
      json(conn, %{success: true})
    end)
  end

  def livekit_token(conn, %{"channelId" => channel_id} = body) do
    with_user(conn, fn caller_id, conn ->
      if not Livekit.is_configured?() do
        json(conn, %{configured: false, url: "", token: "", roomName: ""})
      else
        access =
          Messages.verify_channel_access(caller_id, channel_id, allow_public_anticeil: false)

        if not access.ok do
          conn
          |> put_status(access[:status] || 403)
          |> json(%{
            ok: false,
            error: access[:error] || "CHANNEL_ACCESS_DENIED",
            message: access[:message] || "Anda tidak memiliki akses ke saluran suara ini."
          })
        else
          active_timeout =
            if access[:hubId], do: Members.get_active_member_timeout(access.hubId, caller_id)

          user_name =
            (body["userName"] || "Anticeil Member") |> to_string() |> String.slice(0, 64)

          is_stage_audience = body["channelType"] == "stage" and body["isSpeaker"] == false
          room_name = "colony_#{channel_id}"

          token =
            Livekit.create_room_token(
              roomName: room_name,
              identity: caller_id,
              name: user_name,
              metadata:
                Jason.encode!(%{
                  userId: caller_id,
                  userName: user_name,
                  userAvatar: body["userAvatar"]
                }),
              canPublish: not is_stage_audience and active_timeout == nil
            )

          e2ee_key =
            :crypto.mac(:hmac, :sha256, Env.jwt_secret(), "dave_room_#{room_name}")
            |> Base.url_encode64(padding: false)

          json(conn, %{
            configured: true,
            url: Livekit.get_public_url(),
            token: token,
            roomName: room_name,
            timedOutUntil: (active_timeout && active_timeout[:until]) || nil,
            e2eeProtocol: "DAVE-AES-GCM",
            e2eeKey: e2ee_key
          })
        end
      end
    end)
  end

  defp with_user(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp send_error_reply(conn, %HttpUpstreamError{} = error, _fallback) do
    conn
    |> put_status(error.status_code)
    |> json(%{error: error.code, message: error.message})
  end

  defp send_error_reply(conn, error, fallback) do
    message = Exception.message(error)

    conn
    |> put_status(500)
    |> json(%{error: "INTERNAL_ERROR", message: if(message == "", do: fallback, else: message)})
  end

  defp ensure_transcriptions_path(base) do
    if String.ends_with?(base, "/audio/transcriptions"),
      do: base,
      else: "#{base}/audio/transcriptions"
  end

  defp pick_key(client_key, server_key) do
    if client_key != "", do: client_key, else: server_key
  end

  defp build_multipart(fields) do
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

  defp decode_base64(value) do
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

  defp decode_json(body) when is_binary(body) do
    case Jason.decode(body) do
      {:ok, decoded} -> decoded
      _ -> %{}
    end
  end

  defp decode_json(body) when is_map(body), do: body
  defp decode_json(_), do: %{}

  defp random_hex(bytes) do
    :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
  end
end
