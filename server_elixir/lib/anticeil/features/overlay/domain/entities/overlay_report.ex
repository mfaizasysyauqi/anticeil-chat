defmodule Anticeil.Features.Overlay.Domain.Entities.OverlayReport do
  @moduledoc """
  Entitas laporan masalah overlay. Murni Elixir: hanya defstruct, typespec,
  dan fungsi konversi tanpa ketergantungan pada Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          id: String.t() | nil,
          user_id: String.t() | nil,
          category: String.t(),
          title: String.t(),
          description: String.t(),
          diagnostics: map(),
          status: String.t(),
          created_at: String.t() | nil
        }

  defstruct [
    :id,
    :user_id,
    :created_at,
    category: "general",
    title: "",
    description: "",
    diagnostics: %{},
    status: "open"
  ]

  @spec new(map()) :: t()
  def new(attrs) when is_map(attrs) do
    %__MODULE__{
      id: fetch(attrs, :id),
      user_id: fetch(attrs, :user_id),
      category: fetch(attrs, :category) || "general",
      title: fetch(attrs, :title) || "",
      description: fetch(attrs, :description) || "",
      diagnostics: fetch(attrs, :diagnostics) || %{},
      status: fetch(attrs, :status) || "open",
      created_at: fetch(attrs, :created_at)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = report) do
    %{
      "id" => report.id,
      "userId" => report.user_id,
      "category" => report.category,
      "title" => report.title,
      "description" => report.description,
      "diagnostics" => report.diagnostics,
      "status" => report.status,
      "createdAt" => report.created_at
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
