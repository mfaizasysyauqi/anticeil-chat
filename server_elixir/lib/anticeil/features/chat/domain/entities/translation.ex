defmodule Anticeil.Features.Chat.Domain.Entities.Translation do
  @moduledoc """
  Entitas terjemahan pesan chat. Murni Elixir: defstruct, typespec, dan
  konversi map tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  @supported_langs ~w(id en ja ko zh es fr de ar)

  @enforce_keys []
  defstruct id: nil,
            translatedText: "",
            detectedLang: "unknown",
            sameLanguage: false,
            cached: false,
            skipped: false,
            provider: "skip"

  @type t :: %__MODULE__{
          id: String.t() | nil,
          translatedText: String.t(),
          detectedLang: String.t(),
          sameLanguage: boolean(),
          cached: boolean(),
          skipped: boolean(),
          provider: String.t()
        }

  @type input_item :: %{id: String.t(), text: String.t()}

  @spec supported_langs() :: [String.t()]
  def supported_langs, do: @supported_langs

  @spec supported?(String.t()) :: boolean()
  def supported?(lang), do: lang in @supported_langs

  @spec new(map()) :: t()
  def new(attrs) when is_map(attrs) do
    %__MODULE__{
      id: fetch(attrs, :id),
      translatedText: fetch(attrs, :translatedText) || "",
      detectedLang: fetch(attrs, :detectedLang) || "unknown",
      sameLanguage: fetch(attrs, :sameLanguage) == true,
      cached: fetch(attrs, :cached) == true,
      skipped: fetch(attrs, :skipped) == true,
      provider: fetch(attrs, :provider) || "skip"
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = translation) do
    %{
      "id" => translation.id,
      "translatedText" => translation.translatedText,
      "detectedLang" => translation.detectedLang,
      "sameLanguage" => translation.sameLanguage,
      "cached" => translation.cached,
      "skipped" => translation.skipped,
      "provider" => translation.provider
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
