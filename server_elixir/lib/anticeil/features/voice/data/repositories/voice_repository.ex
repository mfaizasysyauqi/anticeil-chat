defmodule Anticeil.Features.Voice.Data.Repositories.VoiceRepository do
  @behaviour Anticeil.Features.Voice.Domain.Repositories.VoiceRepository

  alias Anticeil.Features.Voice.Ai.Tts
  alias Anticeil.Features.Voice.Data

  @impl true
  def list_dub_entries(user_id, channel_id), do: Data.list_dub_entries(user_id, channel_id)

  @impl true
  def insert_dub_entry(entry) do
    Data.insert_dub_entry(entry)
    :ok
  end

  @impl true
  def remove_dub_entry(user_id, id, channel_id) do
    Data.remove_dub_entry(user_id, id, channel_id)
    :ok
  end

  @impl true
  def list_interview_entries(user_id, channel_id),
    do: Data.list_interview_entries(user_id, channel_id)

  @impl true
  def synthesize_tts(params) do
    {:ok, Tts.synthesize_tts_audio(params)}
  rescue
    error -> {:error, error}
  end
end
