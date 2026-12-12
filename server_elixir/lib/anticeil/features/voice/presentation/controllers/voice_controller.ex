defmodule Anticeil.Features.Voice.Presentation.Controllers.VoiceController do
  use AnticeilWeb, :controller

  alias Anticeil.Config.Env
  alias Anticeil.Features.Voice.Ai.{Providers, Tts}
  alias Anticeil.Features.Voice.Presentation.Actions.{Dub, Interview, LivekitToken, Transcribe}
  import Anticeil.Features.Voice.Presentation.Actions.Support

  def capabilities(conn, _params) do
    json(conn, %{
      groqSttConfigured: Env.groq_api_key() != "",
      openaiSttConfigured: Env.openai_api_key() != "",
      serverLlmConfigured: Providers.get_server_fallback_ai_target() != nil,
      elevenLabsConfigured: Env.elevenlabs_api_key() != ""
    })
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

  def transcribe(conn, body), do: Transcribe.transcribe(conn, body)
  def dub_state(conn, params), do: Dub.dub_state(conn, params)
  def dub_update_preferences(conn, body), do: Dub.dub_update_preferences(conn, body)
  def dub_translate(conn, body), do: Dub.dub_translate(conn, body)
  def dub_delete_entry(conn, params), do: Dub.dub_delete_entry(conn, params)
  def dub_clear_entries(conn, params), do: Dub.dub_clear_entries(conn, params)
  def interview_state(conn, params), do: Interview.interview_state(conn, params)
  def interview_update_context(conn, body), do: Interview.interview_update_context(conn, body)
  def interview_answer(conn, body), do: Interview.interview_answer(conn, body)
  def interview_delete_entry(conn, params), do: Interview.interview_delete_entry(conn, params)
  def interview_clear_entries(conn, params), do: Interview.interview_clear_entries(conn, params)
  def livekit_token(conn, body), do: LivekitToken.livekit_token(conn, body)
end
