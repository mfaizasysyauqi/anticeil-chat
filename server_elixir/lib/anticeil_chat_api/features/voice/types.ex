defmodule AnticeilChatApi.Features.Voice.Types do
  @default_elevenlabs_voice_id "21m00Tcm4TlvDq8ikWAM"

  @lang_labels %{
    "id" => "Bahasa Indonesia",
    "en" => "English",
    "ja" => "Japanese (日本語)",
    "ko" => "Korean (한국어)",
    "zh" => "Mandarin Chinese (中文)",
    "ar" => "Arabic (العربية)",
    "es" => "Spanish (Español)",
    "fr" => "French (Français)",
    "de" => "German (Deutsch)"
  }

  @bcp47_map %{
    "id" => "id-ID",
    "en" => "en-US",
    "ja" => "ja-JP",
    "ko" => "ko-KR",
    "zh" => "zh-CN",
    "ar" => "ar-SA",
    "es" => "es-ES",
    "fr" => "fr-FR",
    "de" => "de-DE"
  }

  @default_dub_prefs %{
    sourceLang: "id",
    targetLang: "en",
    autoDubEnabled: true,
    autoVadEnabled: false,
    broadcastToCall: true,
    listenToPeers: true,
    ttsEngine: "browser",
    elevenLabsKey: ""
  }

  @default_interview_context %{
    roleTitle: "",
    candidateBio: "",
    speechLang: "id-ID"
  }

  def default_elevenlabs_voice_id, do: @default_elevenlabs_voice_id
  def lang_labels, do: @lang_labels
  def bcp47_map, do: @bcp47_map
  def default_dub_prefs, do: @default_dub_prefs
  def default_interview_context, do: @default_interview_context
end
