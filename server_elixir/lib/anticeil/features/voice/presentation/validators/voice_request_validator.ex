defmodule Anticeil.Features.Voice.Presentation.Validators.VoiceRequestValidator do
  @moduledoc "Validasi schemaless untuk payload voice (transkripsi, TTS, dub)."

  import Ecto.Changeset

  @transcribe_types %{
    audioBase64: :string,
    mimeType: :string,
    fileName: :string,
    language: :string,
    provider: :string,
    apiKey: :string,
    baseUrl: :string
  }

  @spec validate_transcribe(map() | nil) :: map()
  def validate_transcribe(params) do
    params = params || %{}

    sanitized =
      {%{}, @transcribe_types}
      |> cast(params, Map.keys(@transcribe_types))
      |> validate_length(:language, max: 8)
      |> apply_changes()
      |> Map.new(fn {key, value} -> {to_string(key), value} end)

    Map.merge(params, sanitized)
  end
end
