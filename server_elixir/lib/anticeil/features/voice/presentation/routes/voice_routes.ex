defmodule Anticeil.Features.Voice.Presentation.Routes.VoiceRoutes do
  @moduledoc "Route voice: token LiveKit dan Atlas Voice (STT/TTS/dub/interview)."

  defmacro livekit_token_route do
    quote do
      post("/channels/:channelId/livekit-token", VoiceController, :livekit_token)
    end
  end

  defmacro atlas_voice_routes do
    quote do
      get("/capabilities", VoiceController, :capabilities)
      post("/transcribe", VoiceController, :transcribe)
      post("/tts", VoiceController, :tts)
      get("/dub/state", VoiceController, :dub_state)
      put("/dub/preferences", VoiceController, :dub_update_preferences)
      post("/dub/translate", VoiceController, :dub_translate)
      delete("/dub/entries/:id", VoiceController, :dub_delete_entry)
      delete("/dub/entries", VoiceController, :dub_clear_entries)
      get("/interview/state", VoiceController, :interview_state)
      put("/interview/context", VoiceController, :interview_update_context)
      post("/interview/answer", VoiceController, :interview_answer)
      delete("/interview/entries/:id", VoiceController, :interview_delete_entry)
      delete("/interview/entries", VoiceController, :interview_clear_entries)
    end
  end
end
