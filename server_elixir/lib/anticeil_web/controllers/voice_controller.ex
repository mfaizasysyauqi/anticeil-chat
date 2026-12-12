defmodule AnticeilWeb.VoiceController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/voice/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Voice.Presentation.Controllers.VoiceController, as: Impl

  def capabilities(conn, params), do: Impl.capabilities(conn, params)
  def transcribe(conn, body), do: Impl.transcribe(conn, body)
  def tts(conn, body), do: Impl.tts(conn, body)
  def dub_state(conn, params), do: Impl.dub_state(conn, params)
  def dub_update_preferences(conn, body), do: Impl.dub_update_preferences(conn, body)
  def dub_translate(conn, body), do: Impl.dub_translate(conn, body)
  def dub_delete_entry(conn, params), do: Impl.dub_delete_entry(conn, params)
  def dub_clear_entries(conn, params), do: Impl.dub_clear_entries(conn, params)
  def interview_state(conn, params), do: Impl.interview_state(conn, params)
  def interview_update_context(conn, body), do: Impl.interview_update_context(conn, body)
  def interview_answer(conn, body), do: Impl.interview_answer(conn, body)
  def interview_delete_entry(conn, params), do: Impl.interview_delete_entry(conn, params)
  def interview_clear_entries(conn, params), do: Impl.interview_clear_entries(conn, params)
  def livekit_token(conn, body), do: Impl.livekit_token(conn, body)
end
