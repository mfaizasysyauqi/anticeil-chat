defmodule Anticeil.Features.Copilot.Data.VoiceSamples do
  @moduledoc """
  Penyimpanan sampel rekaman suara kloning: selalu di database (kolom
  `voice_profiles.sample_audio`) dan, bila S3 dikonfigurasi, juga di storage
  objek (`sample_storage_key`). Penghapusan membersihkan keduanya.
  """

  alias Anticeil.Features.Media.Storage

  @allowed_types %{
    "audio/webm" => "webm",
    "audio/ogg" => "ogg",
    "audio/mp4" => "m4a",
    "audio/mpeg" => "mp3",
    "audio/wav" => "wav",
    "audio/x-wav" => "wav"
  }

  def allowed_content_types, do: Map.keys(@allowed_types)

  def normalize_content_type(raw) do
    clean = raw |> to_string() |> String.trim() |> String.downcase() |> String.split(";") |> List.first()

    if Map.has_key?(@allowed_types, clean), do: clean, else: nil
  end

  def store(voice_id, audio_bytes, content_type) do
    storage_key = upload(voice_id, audio_bytes, content_type)

    %{
      inline: Base.encode64(audio_bytes),
      storageKey: storage_key,
      contentType: content_type
    }
  end

  def delete(storage_key) when storage_key in [nil, ""], do: :ok
  def delete(storage_key), do: Storage.delete_stored_media_object(storage_key)

  defp upload(voice_id, audio_bytes, content_type) do
    if Storage.is_s3_configured?() do
      extension = Map.fetch!(@allowed_types, content_type)
      key = "copilot/voices/#{voice_id}.#{extension}"

      case Storage.sign_and_send_s3("PUT", key, audio_bytes, content_type) do
        %{ok: true} -> key
        _ -> nil
      end
    end
  end
end
