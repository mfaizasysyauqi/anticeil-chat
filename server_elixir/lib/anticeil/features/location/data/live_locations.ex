defmodule Anticeil.Features.Location.Data.LiveLocations do
  alias Anticeil.Core.{Db, Time}

  @table_checked {__MODULE__, :table_checked}
  @max_minutes 480
  @default_minutes 15

  @create_table """
  CREATE TABLE IF NOT EXISTS anticeil_live_locations (
    id VARCHAR(64) PRIMARY KEY,
    channel_id VARCHAR(128) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    accuracy DOUBLE PRECISION,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
  )
  """

  @create_index """
  CREATE INDEX IF NOT EXISTS anticeil_live_locations_channel_idx
  ON anticeil_live_locations (channel_id, expires_at)
  """

  @add_ended_at """
  ALTER TABLE anticeil_live_locations ADD COLUMN IF NOT EXISTS ended_at TIMESTAMP WITH TIME ZONE
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_table),
           {:ok, _} <- Db.query(@create_index),
           {:ok, _} <- Db.query(@add_ended_at) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def list_for_channel(channel_id) do
    ensure_table()
    purge_expired()

    case Db.query(
           """
           SELECT * FROM anticeil_live_locations
           WHERE channel_id = $1 AND started_at > NOW() - INTERVAL '24 hours'
           ORDER BY started_at ASC
           """,
           [to_string(channel_id)]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_share/1)
      {:error, _} -> []
    end
  end

  def start(user_id, channel_id, body) when is_map(body) do
    ensure_table()
    latitude = to_number(body["latitude"])
    longitude = to_number(body["longitude"])
    accuracy = to_number(body["accuracy"])
    minutes = clamp_minutes(body["durationMinutes"])

    if valid_coordinates?(latitude, longitude) do
      Db.query(
        """
        UPDATE anticeil_live_locations
        SET ended_at = NOW()
        WHERE channel_id = $1 AND user_id = $2 AND ended_at IS NULL
        """,
        [to_string(channel_id), user_id]
      )

      id = "loc_#{:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower)}"
      expires_at = DateTime.add(DateTime.utc_now(), minutes * 60, :second)

      case Db.query(
             """
             INSERT INTO anticeil_live_locations (id, channel_id, user_id, latitude, longitude, accuracy, expires_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)
             RETURNING *
             """,
             [id, to_string(channel_id), user_id, latitude, longitude, accuracy, expires_at]
           ) do
        {:ok, [row | _]} -> {:ok, to_share(row)}
        {:error, _} -> {:error, "Gagal membagikan lokasi."}
      end
    else
      {:error, "Lokasi tidak valid."}
    end
  end

  def update(user_id, id, body) when is_map(body) do
    ensure_table()
    latitude = to_number(body["latitude"])
    longitude = to_number(body["longitude"])

    if valid_coordinates?(latitude, longitude) do
      case Db.query(
             """
             UPDATE anticeil_live_locations
             SET latitude = $1, longitude = $2, updated_at = NOW()
             WHERE id = $3 AND user_id = $4 AND expires_at > NOW() AND ended_at IS NULL
             RETURNING *
             """,
             [latitude, longitude, to_string(id), user_id]
           ) do
        {:ok, [row | _]} -> {:ok, to_share(row)}
        _ -> {:error, :not_found}
      end
    else
      {:error, "Lokasi tidak valid."}
    end
  end

  def stop(user_id, id) do
    ensure_table()

    case Db.query(
           """
           UPDATE anticeil_live_locations
           SET ended_at = COALESCE(ended_at, NOW())
           WHERE id = $1 AND user_id = $2
           RETURNING *
           """,
           [to_string(id), user_id]
         ) do
      {:ok, [row | _]} -> {:ok, to_share(row)}
      _ -> {:error, :not_found}
    end
  end

  defp clamp_minutes(value) do
    minutes = if is_number(value), do: trunc(value), else: @default_minutes
    minutes |> max(1) |> min(@max_minutes)
  end

  defp to_number(value) when is_number(value), do: value * 1.0

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil

  defp valid_coordinates?(latitude, longitude)
       when is_number(latitude) and is_number(longitude) do
    abs(latitude) <= 90 and abs(longitude) <= 180
  end

  defp valid_coordinates?(_, _), do: false

  defp purge_expired do
    Db.query(
      """
      DELETE FROM anticeil_live_locations
      WHERE COALESCE(ended_at, expires_at) < NOW() - INTERVAL '1 day'
      """
    )
  end

  defp to_share(row) do
    ended =
      row["ended_at"] != nil or
        (is_struct(row["expires_at"], DateTime) and
           DateTime.compare(row["expires_at"], DateTime.utc_now()) != :gt)

    %{
      "id" => row["id"],
      "channelId" => row["channel_id"],
      "userId" => row["user_id"],
      "latitude" => row["latitude"],
      "longitude" => row["longitude"],
      "accuracy" => row["accuracy"],
      "ended" => ended,
      "startedAt" => Time.to_js_iso(row["started_at"]),
      "updatedAt" => Time.to_js_iso(row["updated_at"]),
      "expiresAt" => Time.to_js_iso(row["expires_at"])
    }
  end
end
