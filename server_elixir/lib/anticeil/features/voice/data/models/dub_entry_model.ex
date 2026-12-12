defmodule Anticeil.Features.Voice.Data.Models.DubEntryModel do
  @moduledoc """
  Pemetaan tabel `anticeil_atlas_dub_entries` beserta konversi ke entitas domain.
  """

  use Ecto.Schema

  alias Anticeil.Core.Time

  @primary_key {:id, :string, autogenerate: false}
  schema "anticeil_atlas_dub_entries" do
    field(:user_id, :string)
    field(:channel_id, :string)
    field(:source_lang, :string)
    field(:target_lang, :string)
    field(:source_text, :string)
    field(:translated_text, :string)
    field(:speaker_name, :string)
    field(:tts_engine, :string)
    field(:created_at, :utc_datetime_usec)
  end

  @spec to_entity(map() | struct()) :: map()
  def to_entity(%__MODULE__{} = model) do
    %{
      id: model.id,
      userId: model.user_id,
      channelId: model.channel_id,
      sourceLang: model.source_lang,
      targetLang: model.target_lang,
      sourceText: model.source_text,
      translatedText: model.translated_text,
      speakerName: model.speaker_name || nil,
      ttsEngine: model.tts_engine || nil,
      createdAt: model.created_at && DateTime.to_iso8601(model.created_at)
    }
  end

  def to_entity(row) when is_map(row) do
    %{
      id: row["id"],
      userId: row["user_id"],
      channelId: row["channel_id"],
      sourceLang: row["source_lang"],
      targetLang: row["target_lang"],
      sourceText: row["source_text"],
      translatedText: row["translated_text"],
      speakerName: row["speaker_name"] || nil,
      ttsEngine: row["tts_engine"] || nil,
      createdAt: Time.to_js_iso(row["created_at"])
    }
  end
end
