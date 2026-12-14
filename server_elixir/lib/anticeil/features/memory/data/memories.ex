defmodule Anticeil.Features.Memory.Data.Memories do
  alias Anticeil.Core.{Db, Ids}
  alias Anticeil.Features.Billing.Plans

  @max_content_chars 600

  @select_fields """
  id, content, source, pinned,
  to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS created_at,
  to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS updated_at,
  CASE
    WHEN last_used_at IS NULL THEN NULL
    ELSE to_char(last_used_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
  END AS last_used_at
  """

  def max_content_chars, do: @max_content_chars

  def ensure_table do
    Db.query("""
    CREATE TABLE IF NOT EXISTS anticeil_memories (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      content TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      pinned BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
      last_used_at TIMESTAMP WITH TIME ZONE
    )
    """)

    Db.query("""
    CREATE INDEX IF NOT EXISTS anticeil_memories_user_idx
    ON anticeil_memories (user_id, pinned DESC, updated_at DESC)
    """)

    :ok
  end

  def list(user_id) do
    ensure_table()

    case Db.query(
           "SELECT #{@select_fields} FROM anticeil_memories WHERE user_id = $1 ORDER BY pinned DESC, updated_at DESC",
           [user_id]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_memory/1)
      {:error, _} -> []
    end
  end

  def get(user_id, id) do
    ensure_table()

    case Db.query(
           "SELECT #{@select_fields} FROM anticeil_memories WHERE id = $1 AND user_id = $2 LIMIT 1",
           [id, user_id]
         ) do
      {:ok, [row | _]} -> to_memory(row)
      _ -> nil
    end
  end

  def usage(user_id) do
    ensure_table()

    case Db.query(
           "SELECT COUNT(*)::int AS count, COALESCE(SUM(LENGTH(content)), 0)::int AS chars FROM anticeil_memories WHERE user_id = $1",
           [user_id]
         ) do
      {:ok, [row | _]} ->
        chars = row["chars"] || 0
        %{count: row["count"] || 0, chars: chars, tokens: tokens_for_chars(chars)}

      _ ->
        %{count: 0, chars: 0, tokens: 0}
    end
  end

  def create(user_id, attrs) do
    ensure_table()

    content = attrs |> Map.get("content", "") |> to_string() |> String.trim()
    source = if attrs["source"] == "auto", do: "auto", else: "manual"

    with :ok <- validate_content(content) do
      limits = Plans.get_memory_limits_for_plan(Plans.get_effective_user_plan(user_id))
      id = Ids.generate_ap_id()

      case Db.query(
             """
             INSERT INTO anticeil_memories (id, user_id, content, source)
             SELECT $1, $2, $3, $4
             WHERE (SELECT COUNT(*) FROM anticeil_memories WHERE user_id = $2) < $5
               AND (SELECT COALESCE(SUM(LENGTH(content)), 0) FROM anticeil_memories WHERE user_id = $2) + LENGTH($3) <= $6
             RETURNING #{@select_fields}
             """,
             [id, user_id, content, source, limits.maxItems, limits.maxTokens * 4]
           ) do
        {:ok, [row | _]} -> {:ok, to_memory(row)}
        {:ok, _} -> {:error, :limit_reached}
        {:error, _} -> {:error, :storage_failed}
      end
    end
  end

  def update(user_id, id, attrs) do
    ensure_table()

    case get(user_id, id) do
      nil ->
        {:error, :not_found}

      memory ->
        content =
          if is_binary(attrs["content"]), do: String.trim(attrs["content"]), else: memory.content

        pinned = if is_boolean(attrs["pinned"]), do: attrs["pinned"], else: memory.pinned

        with :ok <- validate_content(content) do
          limits = Plans.get_memory_limits_for_plan(Plans.get_effective_user_plan(user_id))
          usage = usage(user_id)
          next_chars = usage.chars - String.length(memory.content) + String.length(content)

          if next_chars > limits.maxTokens * 4 do
            {:error, :limit_reached}
          else
            case Db.query(
                   """
                   UPDATE anticeil_memories
                   SET content = $3, pinned = $4, updated_at = NOW()
                   WHERE id = $1 AND user_id = $2
                   RETURNING #{@select_fields}
                   """,
                   [id, user_id, content, pinned]
                 ) do
              {:ok, [row | _]} -> {:ok, to_memory(row)}
              _ -> {:error, :not_found}
            end
          end
        end
    end
  end

  def delete(user_id, id) do
    ensure_table()

    case Db.query("DELETE FROM anticeil_memories WHERE id = $1 AND user_id = $2", [id, user_id]) do
      {:ok, _} -> :ok
      {:error, _} -> {:error, :storage_failed}
    end
  end

  defp validate_content(content) do
    cond do
      content == "" ->
        {:error, :invalid, "Memori tidak boleh kosong."}

      String.length(content) > @max_content_chars ->
        {:error, :invalid, "Memori maksimal #{@max_content_chars} karakter."}

      true ->
        :ok
    end
  end

  defp to_memory(row) do
    content = row["content"] || ""

    %{
      id: row["id"],
      content: content,
      source: row["source"] || "manual",
      pinned: row["pinned"] == true,
      tokens: tokens_for_text(content),
      createdAt: row["created_at"],
      updatedAt: row["updated_at"],
      lastUsedAt: row["last_used_at"]
    }
  end

  defp tokens_for_text(text), do: max(1, div(String.length(text) + 3, 4))

  defp tokens_for_chars(chars) when chars <= 0, do: 0
  defp tokens_for_chars(chars), do: div(chars + 3, 4)
end
