defmodule Anticeil.Features.Voice.Presentation.Actions.Interview do
  alias Anticeil.Features.Voice.Presentation.Actions.Support

  def interview_state(conn, params) do
    Support.with_user(conn, fn user_id, conn ->
      context =
        Anticeil.Core.Kv.get(
          "atlas_interview_context_#{user_id}",
          Anticeil.Features.Voice.Types.default_interview_context()
        )

      context = if is_map(context), do: context, else: %{}
      qa_list = Anticeil.Features.Voice.Data.list_interview_entries(user_id, params["channelId"])

      Phoenix.Controller.json(conn, %{
        context:
          Anticeil.Features.Voice.Usecases.with_defaults(
            Anticeil.Features.Voice.Types.default_interview_context(),
            context
          ),
        qaList: qa_list
      })
    end)
  end

  def interview_update_context(conn, body) do
    Support.with_user(conn, fn user_id, conn ->
      existing =
        Anticeil.Core.Kv.get(
          "atlas_interview_context_#{user_id}",
          Anticeil.Features.Voice.Types.default_interview_context()
        )

      next =
        Anticeil.Features.Voice.Usecases.merge_interview_context(existing: existing, patch: body)

      Anticeil.Core.Kv.set("atlas_interview_context_#{user_id}", next)
      Phoenix.Controller.json(conn, next)
    end)
  end

  def interview_answer(conn, body) do
    Support.with_user(conn, fn user_id, conn ->
      question = body["question"] |> to_string() |> String.trim()

      cond do
        question == "" ->
          conn
          |> Plug.Conn.put_status(400)
          |> Phoenix.Controller.json(%{
            error: "EMPTY_QUESTION",
            message: "Pertanyaan wawancara tidak boleh kosong."
          })

        String.length(question) > 4000 ->
          conn
          |> Plug.Conn.put_status(400)
          |> Phoenix.Controller.json(%{
            error: "QUESTION_TOO_LONG",
            message: "Pertanyaan maksimal 4.000 karakter."
          })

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

    history_context =
      Anticeil.Features.Voice.Usecases.format_recent_interview_history(body["recentHistory"])

    prompt =
      Anticeil.Features.Voice.Usecases.build_interview_prompt(
        replyLang: reply_lang,
        roleTitle: role_title,
        candidateBio: candidate_bio,
        historyContext: history_context,
        speaker: speaker,
        question: question
      )

    try do
      answer =
        Anticeil.Features.Voice.Ai.Llm.call_server_llm(%{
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
        id: "qa_#{System.system_time(:millisecond)}_#{Support.random_hex(3)}",
        userId: user_id,
        channelId: channel_id,
        speaker: speaker,
        question: question,
        answer: answer,
        roleTitle: if(role_title == "", do: nil, else: role_title),
        createdAt: Anticeil.Core.Time.now_iso()
      }

      Anticeil.Features.Voice.Data.insert_interview_entry(entry)
      Phoenix.Controller.json(conn, %{entry: entry})
    rescue
      error -> Support.send_error_reply(conn, error, "Gagal menghasilkan jawaban AI.")
    end
  end

  def interview_delete_entry(conn, %{"id" => id}) do
    Support.with_user(conn, fn user_id, conn ->
      Anticeil.Features.Voice.Data.remove_interview_entry(user_id, id)
      Phoenix.Controller.json(conn, %{success: true, id: id})
    end)
  end

  def interview_clear_entries(conn, params) do
    Support.with_user(conn, fn user_id, conn ->
      Anticeil.Features.Voice.Data.remove_interview_entry(user_id, nil, params["channelId"])
      Phoenix.Controller.json(conn, %{success: true})
    end)
  end
end
