defmodule Anticeil.Features.Voice.Domain.Entities.DubEntry do
  @moduledoc """
  Entitas riwayat dubbing suara. Murni Elixir: struct, typespec dan konversi map.
  """

  @type t :: %__MODULE__{
          id: String.t() | nil,
          userId: String.t() | nil,
          channelId: String.t(),
          sourceLang: String.t(),
          targetLang: String.t(),
          sourceText: String.t(),
          translatedText: String.t(),
          speakerName: String.t() | nil,
          ttsEngine: String.t() | nil,
          createdAt: String.t() | nil
        }

  defstruct [
    :id,
    :userId,
    :speakerName,
    :ttsEngine,
    :createdAt,
    channelId: "standalone",
    sourceLang: "id",
    targetLang: "en",
    sourceText: "",
    translatedText: ""
  ]

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      id: fetch(map, :id),
      userId: fetch(map, :userId),
      channelId: fetch(map, :channelId) || "standalone",
      sourceLang: fetch(map, :sourceLang) || "id",
      targetLang: fetch(map, :targetLang) || "en",
      sourceText: fetch(map, :sourceText) || "",
      translatedText: fetch(map, :translatedText) || "",
      speakerName: fetch(map, :speakerName),
      ttsEngine: fetch(map, :ttsEngine),
      createdAt: fetch(map, :createdAt)
    }
  end

  @spec to_record(t()) :: map()
  def to_record(%__MODULE__{} = entry) do
    %{
      id: entry.id,
      userId: entry.userId,
      channelId: entry.channelId,
      sourceLang: entry.sourceLang,
      targetLang: entry.targetLang,
      sourceText: entry.sourceText,
      translatedText: entry.translatedText,
      speakerName: entry.speakerName,
      ttsEngine: entry.ttsEngine,
      createdAt: entry.createdAt
    }
  end

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end
end
