defmodule Anticeil.Features.Community.Engine.ModerationActions.Support do
  alias Anticeil.Core.Db

  def delete_user_messages_in_hub(hub_id, user_id, days) do
    case Db.query(
           """
           DELETE FROM anticeil_community_messages
           WHERE sender_id = $1
             AND channel_id IN (SELECT id FROM anticeil_community_channels WHERE hub_id = $2)
             AND created_at >= NOW() - make_interval(days => $3)
           RETURNING id
           """,
           [user_id, hub_id, days]
         ) do
      {:ok, rows} -> length(rows)
      _ -> 0
    end
  end

  def persist_store(name, data) do
    Anticeil.Features.Community.Engine.KvParity.persist_core_store_kv(name, data)
  end

  def parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  def parse_json(value, fallback), do: value || fallback

  def random_suffix do
    :crypto.strong_rand_bytes(2) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  def to_int(nil), do: 0
  def to_int(value) when is_integer(value), do: value
  def to_int(value) when is_float(value), do: trunc(value)

  def to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  def to_int(_), do: 0
end
