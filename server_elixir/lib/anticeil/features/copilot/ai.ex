defmodule Anticeil.Features.Copilot.Ai do
  alias Anticeil.Features.Copilot.Ai.{Llm, Voice}

  def omniroute_stt_model, do: Voice.omniroute_stt_model()

  def resolve_voice_playback_params(embedding_ref),
    do: Voice.resolve_voice_playback_params(embedding_ref)

  def call_omniroute_chat(params), do: Llm.call_omniroute_chat(params)
  def transcribe_copilot_audio(params), do: Voice.transcribe_copilot_audio(params)
  def synthesize_kokoro_speech(params), do: Voice.synthesize_kokoro_speech(params)
  def process_interviewer_turn(params), do: Llm.process_interviewer_turn(params)
  def translate_applicant_speech(params), do: Llm.translate_applicant_speech(params)
  def process_applicant_turn(params), do: Llm.process_applicant_turn(params)
  def generate_warmup_turn(params), do: Llm.generate_warmup_turn(params)
end
