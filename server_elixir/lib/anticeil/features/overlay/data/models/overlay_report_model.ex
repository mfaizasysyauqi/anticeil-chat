defmodule Anticeil.Features.Overlay.Data.Models.OverlayReportModel do
  @moduledoc """
  Pemetaan tabel `anticeil_overlay_reports` ke struct Elixir beserta konversi
  ke entity domain. Query tetap menggunakan SQL mentah di repository karena
  skema tabel dibuat runtime oleh engine.
  """

  use Ecto.Schema

  alias Anticeil.Features.Overlay.Domain.Entities.OverlayReport

  @primary_key {:id, :string, autogenerate: false}
  schema "anticeil_overlay_reports" do
    field(:user_id, :string)
    field(:category, :string, default: "general")
    field(:title, :string)
    field(:description, :string)
    field(:diagnostics, :map, default: %{})
    field(:status, :string, default: "open")
    field(:created_at, :utc_datetime_usec)
  end

  @spec to_entity(map() | struct()) :: OverlayReport.t()
  def to_entity(%__MODULE__{} = model) do
    OverlayReport.new(%{
      id: model.id,
      user_id: model.user_id,
      category: model.category,
      title: model.title,
      description: model.description,
      diagnostics: model.diagnostics || %{},
      status: model.status,
      created_at: model.created_at && DateTime.to_iso8601(model.created_at)
    })
  end

  def to_entity(row) when is_map(row) do
    OverlayReport.new(%{
      id: row["id"],
      user_id: row["user_id"],
      category: row["category"],
      title: row["title"],
      description: row["description"],
      diagnostics: parse_diagnostics(row["diagnostics"]),
      status: row["status"],
      created_at: Anticeil.Core.Time.to_js_iso(row["created_at"])
    })
  end

  defp parse_diagnostics(nil), do: %{}

  defp parse_diagnostics(value) when is_map(value), do: value

  defp parse_diagnostics(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} when is_map(decoded) -> decoded
      _ -> %{}
    end
  end

  defp parse_diagnostics(_), do: %{}
end
