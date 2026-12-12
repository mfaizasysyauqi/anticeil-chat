defmodule Anticeil.Features.Media.Data.Models.MediaObjectModel do
  @moduledoc """
  Pemetaan tabel `anticeil_media_objects` beserta konversi ke entity domain.
  Query tetap memakai SQL mentah di repository karena skema tabel dibuat runtime.
  """

  use Ecto.Schema

  alias Anticeil.Features.Media.Domain.Entities.MediaObject

  @primary_key {:s3_key, :string, autogenerate: false}
  schema "anticeil_media_objects" do
    field(:scope, :string, default: "personal")
    field(:owner_id, :string)
    field(:colony_id, :string)
    field(:channel_id, :string)
    field(:message_id, :string)
    field(:mime_type, :string)
    field(:size_bytes, :integer, default: 0)
    field(:remaining_ttl_seconds, :integer, default: 0)
    field(:is_paused, :boolean, default: false)
    field(:last_ticked_at, :utc_datetime_usec)
    field(:created_at, :utc_datetime_usec)
    field(:expired_at, :utc_datetime_usec)
    field(:deleted_at, :utc_datetime_usec)
  end

  @spec to_entity(map() | struct()) :: MediaObject.t()
  def to_entity(%__MODULE__{} = model) do
    model
    |> Map.from_struct()
    |> Map.put(:s3_key, model.s3_key)
    |> to_entity()
  end

  def to_entity(row) when is_map(row), do: MediaObject.new(row)
end
