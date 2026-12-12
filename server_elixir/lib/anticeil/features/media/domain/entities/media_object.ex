defmodule Anticeil.Features.Media.Domain.Entities.MediaObject do
  @moduledoc """
  Entitas objek media tersimpan beserta status retensinya. Murni Elixir tanpa
  ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          s3_key: String.t() | nil,
          scope: String.t(),
          owner_id: String.t() | nil,
          colony_id: String.t() | nil,
          channel_id: String.t() | nil,
          message_id: String.t() | nil,
          mime_type: String.t() | nil,
          size_bytes: non_neg_integer(),
          remaining_ttl_seconds: non_neg_integer(),
          is_paused: boolean(),
          last_ticked_at: String.t() | nil,
          created_at: String.t() | nil,
          expired_at: String.t() | nil,
          deleted_at: String.t() | nil
        }

  defstruct s3_key: nil,
            scope: "personal",
            owner_id: nil,
            colony_id: nil,
            channel_id: nil,
            message_id: nil,
            mime_type: nil,
            size_bytes: 0,
            remaining_ttl_seconds: 0,
            is_paused: false,
            last_ticked_at: nil,
            created_at: nil,
            expired_at: nil,
            deleted_at: nil

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      s3_key: fetch(map, :s3_key) || fetch(map, :s3Key),
      scope: fetch(map, :scope) || "personal",
      owner_id: fetch(map, :owner_id) || fetch(map, :ownerId),
      colony_id: fetch(map, :colony_id) || fetch(map, :colonyId),
      channel_id: fetch(map, :channel_id) || fetch(map, :channelId),
      message_id: fetch(map, :message_id) || fetch(map, :messageId),
      mime_type: fetch(map, :mime_type) || fetch(map, :mimeType),
      size_bytes: to_int(fetch(map, :size_bytes) || fetch(map, :sizeBytes)),
      remaining_ttl_seconds: to_int(fetch(map, :remaining_ttl_seconds)),
      is_paused: (fetch(map, :is_paused) || fetch(map, :isPaused)) == true,
      last_ticked_at: fetch(map, :last_ticked_at),
      created_at: fetch(map, :created_at),
      expired_at: fetch(map, :expired_at),
      deleted_at: fetch(map, :deleted_at)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = media) do
    %{
      "s3Key" => media.s3_key,
      "scope" => media.scope,
      "ownerId" => media.owner_id,
      "colonyId" => media.colony_id,
      "channelId" => media.channel_id,
      "messageId" => media.message_id,
      "mimeType" => media.mime_type,
      "sizeBytes" => media.size_bytes,
      "remainingTtlSeconds" => media.remaining_ttl_seconds,
      "isPaused" => media.is_paused,
      "lastTickedAt" => media.last_ticked_at,
      "createdAt" => media.created_at,
      "expiredAt" => media.expired_at,
      "deletedAt" => media.deleted_at
    }
  end

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
