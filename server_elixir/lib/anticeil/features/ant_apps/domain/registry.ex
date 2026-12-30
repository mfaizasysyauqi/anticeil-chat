defmodule Anticeil.Features.AntApps.Domain.Registry do
  @moduledoc """
  Registry tunggal aplikasi native Anticeil. Fitur lain mengambil id, nama,
  dan kategori dari sini alih-alih menulis ulang daftarnya.
  """

  @aliases %{
    "atlas-interview" => "interview-copilot",
    "atlas-live-dub" => "live-dub"
  }

  @apps [
    %{id: "interview-copilot", name: "Interview Copilot", category: "productivity"},
    %{id: "live-dub", name: "Live Dub", category: "productivity"},
    %{id: "color-cards", name: "Color Cards", category: "game"},
    %{id: "orb-feast", name: "Orb Feast", category: "game"},
    %{id: "ludo-portal", name: "Ludo Portal", category: "game"},
    %{id: "worm-coil", name: "Worm Coil", category: "game"},
    %{id: "jolly-tycoon", name: "Jolly Tycoon", category: "game"},
    %{id: "wonder-ladders", name: "Wonder Ladders", category: "game"},
    %{id: "gilded-chess", name: "Gilded Chess", category: "game"},
    %{id: "arcane-hockey", name: "Arcane Hockey", category: "game"},
    %{id: "monarch-billiards", name: "Monarch Billiards", category: "game"},
    %{id: "lawn-barrage", name: "Lawn Barrage", category: "game"},
    %{id: "piece-harmony", name: "Piece Harmony", category: "game"},
    %{id: "wild-putt", name: "Wild Putt", category: "game"},
    %{id: "anticeil-flow", name: "Flow Builder", category: "productivity"},
    %{id: "watch-together", name: "Watch Together", category: "entertainment"},
    %{id: "whiteboard", name: "Whiteboard", category: "productivity"},
    %{id: "screenshare", name: "Share Screen", category: "productivity"}
  ]

  def apps, do: @apps

  def ids, do: Enum.map(@apps, & &1.id)

  def get(id), do: Enum.find(@apps, &(&1.id == normalize_id(id)))

  def native?(id), do: get(id) != nil

  def aliases, do: @aliases

  def normalize_id(nil), do: nil

  def normalize_id(id) do
    clean = id |> to_string() |> String.trim()
    Map.get(@aliases, clean, clean)
  end
end
