defmodule Anticeil.Features.AntApps.Domain.Registry do
  @moduledoc """
  Registry tunggal aplikasi native Anticeil. Fitur lain mengambil id, nama,
  dan kategori dari sini alih-alih menulis ulang daftarnya.
  """

  @aliases %{
    "atlas-interview" => "atlas-copilot",
    "atlas-live-dub" => "atlas-copilot"
  }

  @apps [
    %{id: "atlas-copilot", name: "Atlas Copilot", category: "productivity"},
    %{id: "anticeil-flow", name: "Anticeil Flow", category: "productivity"},
    %{id: "watch-together", name: "Watch Together", category: "entertainment"},
    %{id: "chess", name: "Chess", category: "game"},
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
