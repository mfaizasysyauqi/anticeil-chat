defmodule Anticeil.Features.Stories.Data.Stories do
  alias Anticeil.Core.{Db, Time}
  alias Anticeil.Features.Community.Engine.Social

  @table_checked {__MODULE__, :table_checked}
  @max_caption 280
  @ttl_hours 24
  @privacy ~w(everyone friends)

  @create_stories """
  CREATE TABLE IF NOT EXISTS anticeil_stories (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(128) NOT NULL,
    media_url TEXT NOT NULL,
    media_type VARCHAR(16) NOT NULL DEFAULT 'image',
    caption TEXT,
    privacy VARCHAR(16) NOT NULL DEFAULT 'friends',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
  )
  """

  @create_stories_index """
  CREATE INDEX IF NOT EXISTS anticeil_stories_user_idx ON anticeil_stories (user_id, expires_at)
  """

  @create_views """
  CREATE TABLE IF NOT EXISTS anticeil_story_views (
    story_id VARCHAR(64) NOT NULL,
    viewer_id VARCHAR(128) NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (story_id, viewer_id)
  )
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_stories),
           {:ok, _} <- Db.query(@create_stories_index),
           {:ok, _} <- Db.query(@create_views) do
        :persistent_term.put(@table_checked, true)
        :ok
      end
    end
  end

  def list_for_user(user_id) do
    ensure_table()
    purge_expired()
    friend_ids = friend_ids(user_id)

    case Db.query(
           """
           SELECT s.*,
                  EXISTS (
                    SELECT 1 FROM anticeil_story_views v
                    WHERE v.story_id = s.id AND v.viewer_id = $1
                  ) AS viewed,
                  (
                    SELECT COUNT(*) FROM anticeil_story_views v
                    WHERE v.story_id = s.id
                  ) AS view_count
           FROM anticeil_stories s
           WHERE s.expires_at > NOW()
             AND (
               s.user_id = $1
               OR (s.user_id = ANY($2) AND s.privacy IN ('friends', 'everyone'))
               OR s.privacy = 'everyone'
             )
           ORDER BY s.created_at DESC
           """,
           [user_id, friend_ids]
         ) do
      {:ok, rows} -> Enum.map(rows, &to_story/1)
      {:error, _} -> []
    end
  end

  def create(user_id, body) when is_map(body) do
    ensure_table()
    media_url = body["mediaUrl"] |> to_string() |> String.trim()
    media_type = if body["mediaType"] == "video", do: "video", else: "image"
    caption = body["caption"] |> to_string() |> String.trim()
    privacy = if body["privacy"] in @privacy, do: body["privacy"], else: "friends"

    cond do
      media_url == "" ->
        {:error, "Media story wajib diisi."}

      String.length(caption) > @max_caption ->
        {:error, "Caption terlalu panjang (maksimal #{@max_caption} karakter)."}

      true ->
        id = "story_#{:crypto.strong_rand_bytes(8) |> Base.encode16(case: :lower)}"
        expires_at = DateTime.add(DateTime.utc_now(), @ttl_hours * 3600, :second)

        case Db.query(
               """
               INSERT INTO anticeil_stories (id, user_id, media_url, media_type, caption, privacy, expires_at)
               VALUES ($1, $2, $3, $4, $5, $6, $7)
               RETURNING *
               """,
               [id, user_id, media_url, media_type, caption, privacy, expires_at]
             ) do
          {:ok, [row | _]} -> {:ok, to_story(row)}
          {:error, _} -> {:error, "Gagal menyimpan story."}
        end
    end
  end

  def update(user_id, story_id, body) when is_map(body) do
    ensure_table()
    caption = body["caption"] |> to_string() |> String.trim()
    privacy = if body["privacy"] in @privacy, do: body["privacy"], else: nil

    if String.length(caption) > @max_caption do
      {:error, "Caption terlalu panjang (maksimal #{@max_caption} karakter)."}
    else
      {sql, params} =
        if privacy do
          {
            "UPDATE anticeil_stories SET caption = $1, privacy = $2 WHERE id = $3 AND user_id = $4 RETURNING *",
            [caption, privacy, to_string(story_id), user_id]
          }
        else
          {
            "UPDATE anticeil_stories SET caption = $1 WHERE id = $2 AND user_id = $3 RETURNING *",
            [caption, to_string(story_id), user_id]
          }
        end

      case Db.query(sql, params) do
        {:ok, [row | _]} -> {:ok, to_story(row)}
        _ -> {:error, :not_found}
      end
    end
  end

  def delete(user_id, story_id) do
    ensure_table()

    case Db.query(
           "DELETE FROM anticeil_stories WHERE id = $1 AND user_id = $2 RETURNING id",
           [to_string(story_id), user_id]
         ) do
      {:ok, [_ | _]} -> :ok
      _ -> {:error, :not_found}
    end
  end

  def mark_viewed(viewer_id, story_id) do
    ensure_table()

    if visible?(viewer_id, story_id) do
      Db.query(
        """
        INSERT INTO anticeil_story_views (story_id, viewer_id)
        VALUES ($1, $2)
        ON CONFLICT (story_id, viewer_id) DO NOTHING
        """,
        [to_string(story_id), viewer_id]
      )

      :ok
    else
      {:error, :not_found}
    end
  end

  def viewers(owner_id, story_id) do
    ensure_table()

    case Db.query(
           "SELECT viewer_id, viewed_at FROM anticeil_story_views WHERE story_id = $1 ORDER BY viewed_at DESC",
           [to_string(story_id)]
         ) do
      {:ok, rows} ->
        if owns?(owner_id, story_id) do
          {:ok,
           Enum.map(rows, fn row ->
             %{
               "userId" => row["viewer_id"],
               "viewedAt" => Time.to_js_iso(row["viewed_at"])
             }
           end)}
        else
          {:error, :not_found}
        end

      {:error, _} ->
        {:error, :not_found}
    end
  end

  defp visible?(viewer_id, story_id) do
    case Db.query(
           "SELECT user_id, privacy, expires_at FROM anticeil_stories WHERE id = $1",
           [to_string(story_id)]
         ) do
      {:ok, [row | _]} ->
        owner = row["user_id"]
        not expired?(row) and
          (owner == viewer_id or
             row["privacy"] == "everyone" or
             (row["privacy"] == "friends" and owner in friend_ids(viewer_id)))

      _ ->
        false
    end
  end

  defp owns?(owner_id, story_id) do
    case Db.query("SELECT user_id FROM anticeil_stories WHERE id = $1", [to_string(story_id)]) do
      {:ok, [%{"user_id" => owner} | _]} -> owner == owner_id
      _ -> false
    end
  end

  defp expired?(row) do
    case row["expires_at"] do
      %DateTime{} = expires_at -> DateTime.compare(expires_at, DateTime.utc_now()) != :gt
      %NaiveDateTime{} = expires_at -> NaiveDateTime.compare(expires_at, NaiveDateTime.utc_now()) != :gt
      _ -> false
    end
  end

  defp friend_ids(user_id) do
    case Social.get_friends(user_id) do
      {:ok, friends} when is_list(friends) ->
        friends
        |> Enum.map(& &1["id"])
        |> Enum.reject(&(&1 in [nil, ""]))
    end
  end

  defp purge_expired do
    Db.query("DELETE FROM anticeil_stories WHERE expires_at < NOW() - INTERVAL '1 day'")
    Db.query(
      "DELETE FROM anticeil_story_views WHERE story_id NOT IN (SELECT id FROM anticeil_stories)"
    )
  end

  defp to_story(row) do
    %{
      "id" => row["id"],
      "userId" => row["user_id"],
      "mediaUrl" => row["media_url"],
      "mediaType" => row["media_type"],
      "caption" => row["caption"] || "",
      "privacy" => row["privacy"],
      "createdAt" => Time.to_js_iso(row["created_at"]),
      "expiresAt" => Time.to_js_iso(row["expires_at"]),
      "viewed" => row["viewed"] == true,
      "viewCount" => to_count(row["view_count"])
    }
  end

  defp to_count(value) when is_integer(value), do: value

  defp to_count(value) when is_binary(value) do
    case Integer.parse(value) do
      {count, _} -> count
      :error -> 0
    end
  end

  defp to_count(_), do: 0
end
