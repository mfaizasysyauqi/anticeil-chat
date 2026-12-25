defmodule Anticeil.Features.Notetaker.Data.NoteComments do
  alias Anticeil.Core.{Db, Time}

  @table_checked {__MODULE__, :table_checked}
  @max_length 2000

  @create_table """
  CREATE TABLE IF NOT EXISTS anticeil_note_comments (
    id VARCHAR(64) PRIMARY KEY,
    note_id TEXT NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    user_name TEXT,
    content TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
  )
  """

  @create_index """
  CREATE INDEX IF NOT EXISTS anticeil_note_comments_note_idx ON anticeil_note_comments (note_id)
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_table),
           {:ok, _} <- Db.query(@create_index) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def list(note_id) do
    ensure_table()

    case Db.query(
           "SELECT * FROM anticeil_note_comments WHERE note_id = $1 ORDER BY created_at ASC",
           [to_string(note_id)]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_comment/1)
      {:error, _} -> []
    end
  end

  def create(user_id, note_id, body) when is_map(body) do
    ensure_table()
    content = body["content"] |> to_string() |> String.trim()

    cond do
      content == "" ->
        {:error, "Komentar tidak boleh kosong."}

      String.length(content) > @max_length ->
        {:error, "Komentar terlalu panjang (maksimal #{@max_length} karakter)."}

      true ->
        id = "ncmt_#{:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower)}"

        case Db.query(
               """
               INSERT INTO anticeil_note_comments (id, note_id, user_id, user_name, content)
               VALUES ($1, $2, $3, $4, $5)
               RETURNING *
               """,
               [
                 id,
                 to_string(note_id),
                 user_id,
                 body["userName"] |> to_string() |> String.trim(),
                 content
               ]
             ) do
          {:ok, [row | _]} -> {:ok, to_comment(row)}
          {:error, _} -> {:error, "Gagal menyimpan komentar."}
        end
    end
  end

  def update(user_id, comment_id, body) when is_map(body) do
    ensure_table()
    content = body["content"] |> to_string() |> String.trim()

    cond do
      content == "" ->
        {:error, "Komentar tidak boleh kosong."}

      String.length(content) > @max_length ->
        {:error, "Komentar terlalu panjang (maksimal #{@max_length} karakter)."}

      true ->
        case Db.query(
               "UPDATE anticeil_note_comments SET content = $1 WHERE id = $2 AND user_id = $3 RETURNING *",
               [content, to_string(comment_id), user_id]
             ) do
          {:ok, [row | _]} -> {:ok, to_comment(row)}
          _ -> {:error, :not_found}
        end
    end
  end

  def delete(user_id, comment_id) do
    ensure_table()

    case Db.query(
           "DELETE FROM anticeil_note_comments WHERE id = $1 AND user_id = $2 RETURNING id",
           [to_string(comment_id), user_id]
         ) do
      {:ok, [_ | _]} -> :ok
      _ -> {:error, :not_found}
    end
  end

  defp to_comment(row) do
    %{
      "id" => row["id"],
      "noteId" => row["note_id"],
      "userId" => row["user_id"],
      "userName" => row["user_name"],
      "content" => row["content"],
      "createdAt" => Time.to_js_iso(row["created_at"])
    }
  end
end
