defmodule Anticeil.Features.Community.Shop.Catalog.DefaultCollections do
  @moduledoc "Koleksi default katalog toko."

  @collections [
    %{
      "id" => "anticeil_originals",
      "name" => "Anticeil Originals Collection",
      "tagline" => "KOLEKSI EKSKLUSIF ANTICEIL",
      "subtitle" =>
        "Koleksi dekorasi avatar, nameplate, bingkai, dan efek profil animasi eksklusif Anticeil.",
      "actionLabel" => "Lihat Koleksi",
      "items" => []
    }
  ]

  def collections, do: @collections
end