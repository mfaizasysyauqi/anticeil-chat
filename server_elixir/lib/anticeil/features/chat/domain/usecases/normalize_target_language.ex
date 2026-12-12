defmodule Anticeil.Features.Chat.Domain.UseCases.NormalizeTargetLanguage do
  @moduledoc "Menormalkan kode bahasa target ke salah satu bahasa yang didukung."

  @supported ~w(id en ja ko zh es fr de ar)

  @spec execute(String.t() | nil) :: String.t()
  def execute(raw) do
    cleaned =
      (raw || "id")
      |> to_string()
      |> String.downcase()
      |> String.trim()
      |> String.slice(0, 5)

    Enum.find(@supported, "id", fn lang ->
      lang != "id" and String.starts_with?(cleaned, lang)
    end)
  end
end
