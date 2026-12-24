defmodule Anticeil.Features.Notetaker.Data.MeetingNotes do
  alias Anticeil.Core.Db

  @default_limit 10
  @max_limit 40
  @table_checked {__MODULE__, :table_checked}

  @create_table """
  CREATE TABLE IF NOT EXISTS anticeil_meeting_notes (
    user_id VARCHAR(128) NOT NULL,
    id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'Meeting',
    created_at TEXT,
    updated_at TEXT,
    duration_ms BIGINT NOT NULL DEFAULT 0,
    language VARCHAR(16) NOT NULL DEFAULT 'id',
    segments TEXT,
    notes TEXT,
    notes_status VARCHAR(16) NOT NULL DEFAULT 'idle',
    notes_error TEXT,
    synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, id)
  )
  """

  @create_index """
  CREATE INDEX IF NOT EXISTS anticeil_meeting_notes_user_idx ON anticeil_meeting_notes (user_id)
  """

  @add_version_column """
  ALTER TABLE anticeil_meeting_notes ADD COLUMN IF NOT EXISTS version INTEGER NOT NULL DEFAULT 1
  """

  @create_shares_table """
  CREATE TABLE IF NOT EXISTS anticeil_note_shares (
    note_id TEXT NOT NULL,
    colony_id VARCHAR(128) NOT NULL,
    shared_by VARCHAR(128) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (note_id, colony_id)
  )
  """

  @add_share_role_column """
  ALTER TABLE anticeil_note_shares ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'view'
  """

  @share_roles ~w(view comment edit)

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_table),
           {:ok, _} <- Db.query(@create_index),
           {:ok, _} <- Db.query(@add_version_column),
           {:ok, _} <- Db.query(@create_shares_table),
           {:ok, _} <- Db.query(@add_share_role_column) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def list(user_id) do
    ensure_table()

    case Db.query(
           """
           SELECT DISTINCT n.* FROM anticeil_meeting_notes n
           WHERE n.user_id = $1 OR EXISTS (
             SELECT 1 FROM anticeil_note_shares s
             JOIN anticeil_community_members m ON m.hub_id = s.colony_id
             WHERE s.note_id = n.id AND m.user_id = $1
           )
           ORDER BY n.created_at DESC NULLS LAST
           """,
           [user_id]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_note/1)
      {:error, _} -> []
    end
  end

  def get(user_id, id) do
    ensure_table()
    id = to_string(id)

    case get_owned(user_id, id) do
      nil ->
        case Db.query(
               """
               SELECT DISTINCT n.* FROM anticeil_meeting_notes n
               JOIN anticeil_note_shares s ON s.note_id = n.id
               JOIN anticeil_community_members m ON m.hub_id = s.colony_id
               WHERE n.id = $2 AND m.user_id = $1
               LIMIT 1
               """,
               [user_id, id]
             ) do
          {:ok, [row | _]} -> to_note(row)
          _ -> nil
        end

      note ->
        note
    end
  end

  def get_owned(user_id, id) do
    ensure_table()

    case Db.query(
           "SELECT * FROM anticeil_meeting_notes WHERE user_id = $1 AND id = $2 LIMIT 1",
           [user_id, to_string(id)]
         ) do
      {:ok, [row | _]} -> to_note(row)
      _ -> nil
    end
  end

  def list_shares(user_id, note_id) do
    ensure_table()

    if get_owned(user_id, note_id) do
      case Db.query(
             "SELECT colony_id, role FROM anticeil_note_shares WHERE note_id = $1 ORDER BY created_at ASC",
             [to_string(note_id)]
           ) do
        {:ok, rows} ->
          {:ok,
           Enum.map(rows, fn row ->
             %{"colonyId" => row["colony_id"], "role" => row["role"] || "view"}
           end)}

        _ ->
          {:ok, []}
      end
    else
      {:error, :not_found}
    end
  end

  def share(user_id, note_id, colony_id, role \\ "view") do
    ensure_table()
    role = to_string(role || "view")
    role = if role in @share_roles, do: role, else: "view"

    if get_owned(user_id, note_id) do
      Db.query(
        "INSERT INTO anticeil_note_shares (note_id, colony_id, shared_by, role) VALUES ($1, $2, $3, $4) ON CONFLICT (note_id, colony_id) DO UPDATE SET role = EXCLUDED.role",
        [to_string(note_id), to_string(colony_id), user_id, role]
      )

      {:ok, :shared}
    else
      {:error, :not_found}
    end
  end

  def unshare(user_id, note_id, colony_id) do
    ensure_table()

    if get_owned(user_id, note_id) do
      Db.query("DELETE FROM anticeil_note_shares WHERE note_id = $1 AND colony_id = $2", [
        to_string(note_id),
        to_string(colony_id)
      ])

      {:ok, :unshared}
    else
      {:error, :not_found}
    end
  end

  def share_role(user_id, note_id) do
    ensure_table()

    case Db.query(
           """
           SELECT s.role FROM anticeil_note_shares s
           JOIN anticeil_community_members m ON m.hub_id = s.colony_id
           WHERE s.note_id = $1 AND m.user_id = $2
           ORDER BY CASE s.role WHEN 'edit' THEN 0 WHEN 'comment' THEN 1 ELSE 2 END
           LIMIT 1
           """,
           [to_string(note_id), user_id]
         ) do
      {:ok, [row | _]} -> row["role"] || "view"
      _ -> nil
    end
  end

  def can_comment?(user_id, note_id) do
    if get_owned(user_id, note_id),
      do: true,
      else: share_role(user_id, note_id) in ["comment", "edit"]
  end

  def can_edit?(user_id, note_id) do
    if get_owned(user_id, note_id),
      do: true,
      else: share_role(user_id, note_id) == "edit"
  end

  def search(user_id, query, limit \\ @default_limit) do
    ensure_table()
    pattern = "%" <> escape_like(to_string(query || "")) <> "%"
    limit = clamp_limit(limit)

    sql = """
    SELECT * FROM anticeil_meeting_notes
    WHERE user_id = $1
      AND (title ILIKE $2 OR segments ILIKE $2 OR notes ILIKE $2)
    ORDER BY created_at DESC NULLS LAST
    LIMIT $3
    """

    case Db.query(sql, [user_id, pattern, limit]) do
      {:ok, rows} -> Enum.map(rows, &to_note/1)
      {:error, _} -> []
    end
  end

  def upsert(user_id, body) when is_map(body) do
    ensure_table()
    id = body["id"] |> to_string() |> String.trim()

    if id == "" do
      {:error, "id catatan wajib diisi."}
    else
      cond do
        existing = get_owned(user_id, id) ->
          upsert_checked(user_id, id, body, existing)

        shared = get(user_id, id) ->
          if share_role(user_id, id) == "edit" do
            upsert_checked(shared["ownerId"], id, body, shared)
          else
            {:error, {:forbidden, shared}}
          end

        true ->
          do_upsert(user_id, id, body)
      end
    end
  end

  defp upsert_checked(target_user_id, id, body, existing) do
    client_version = body["version"]

    if is_integer(client_version) and (existing["version"] || 1) != client_version do
      {:error, {:conflict, existing}}
    else
      do_upsert(target_user_id, id, body)
    end
  end

  defp do_upsert(user_id, id, body) do
    sql = """
    INSERT INTO anticeil_meeting_notes
      (user_id, id, title, created_at, updated_at, duration_ms, language, segments, notes, notes_status, notes_error)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    ON CONFLICT (user_id, id) DO UPDATE SET
      title = EXCLUDED.title,
      created_at = EXCLUDED.created_at,
      updated_at = EXCLUDED.updated_at,
      duration_ms = EXCLUDED.duration_ms,
      language = EXCLUDED.language,
      segments = EXCLUDED.segments,
      notes = EXCLUDED.notes,
      notes_status = EXCLUDED.notes_status,
      notes_error = EXCLUDED.notes_error,
      version = anticeil_meeting_notes.version + 1,
      synced_at = NOW()
    RETURNING *
    """

    params = [
      user_id,
      id,
      text(body["title"]) || "Meeting",
      text(body["createdAt"]),
      text(body["updatedAt"]),
      integer(body["durationMs"]),
      text(body["language"]) || "id",
      encode(body["segments"]),
      encode(body["notes"]),
      text(body["notesStatus"]) || "idle",
      text(body["notesError"])
    ]

    case Db.query(sql, params) do
      {:ok, [row | _]} -> {:ok, to_note(row)}
      {:error, _} -> {:error, "Gagal menyimpan catatan meeting."}
    end
  end

  def delete(user_id, id) do
    ensure_table()

    case Db.query(
           "DELETE FROM anticeil_meeting_notes WHERE user_id = $1 AND id = $2 RETURNING id",
           [
             user_id,
             to_string(id)
           ]
         ) do
      {:ok, [_ | _]} -> :ok
      _ -> {:error, :not_found}
    end
  end

  defp to_note(row) do
    %{
      "id" => row["id"],
      "title" => row["title"],
      "createdAt" => row["created_at"],
      "updatedAt" => row["updated_at"],
      "durationMs" => row["duration_ms"] || 0,
      "language" => row["language"],
      "segments" => decode(row["segments"], []),
      "notes" => decode(row["notes"], nil),
      "notesStatus" => row["notes_status"],
      "notesError" => row["notes_error"],
      "ownerId" => row["user_id"],
      "version" => row["version"] || 1
    }
  end

  defp encode(nil), do: nil
  defp encode(value), do: Jason.encode!(value)

  defp decode(nil, default), do: default
  defp decode("", default), do: default

  defp decode(value, default) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> default
    end
  end

  defp decode(_value, default), do: default

  defp text(nil), do: nil

  defp text(value) do
    text = value |> to_string() |> String.trim()
    if text == "", do: nil, else: text
  end

  defp integer(value) when is_integer(value), do: value

  defp integer(value) do
    case Integer.parse(to_string(value || "")) do
      {number, _} -> number
      _ -> 0
    end
  end

  defp clamp_limit(value) do
    case Integer.parse(to_string(value || "")) do
      {limit, _} when limit > 0 -> limit |> min(@max_limit)
      _ -> @default_limit
    end
  end

  defp escape_like(value) do
    value
    |> String.replace("\\", "\\\\")
    |> String.replace("%", "\\%")
    |> String.replace("_", "\\_")
  end
end
