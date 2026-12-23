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

  @add_media_key """
  ALTER TABLE anticeil_stories ADD COLUMN IF NOT EXISTS media_key TEXT
  """

  @create_views """
  CREATE TABLE IF NOT EXISTS anticeil_story_views (
    story_id VARCHAR(64) NOT NULL,
    viewer_id VARCHAR(128) NOT NULL,
    viewed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (story_id, viewer_id)
  )
  """

  @create_reactions """
  CREATE TABLE IF NOT EXISTS anticeil_story_reactions (
    story_id VARCHAR(64) NOT NULL,
    user_id VARCHAR(128) NOT NULL,
    emoji VARCHAR(16) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    PRIMARY KEY (story_id, user_id, emoji)
  )
  """

  def ensure_table do
    if :persistent_term.get(@table_checked, false) do
      :ok
    else
      with {:ok, _} <- Db.query(@create_stories),
           {:ok, _} <- Db.query(@create_stories_index),
           {:ok, _} <- Db.query(@add_media_key),
           {:ok, _} <- Db.query(@create_views),
           {:ok, _} <- Db.query(@create_reactions) do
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
      {:ok, rows} ->
        rows
        |> Enum.map(&to_story/1)
        |> attach_reactions(user_id)

      {:error, _} ->
        []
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
        media_key = body["mediaKey"] |> to_string() |> String.trim()

        case Db.query(
               """
               INSERT INTO anticeil_stories (id, user_id, media_url, media_type, caption, privacy, expires_at, media_key)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
               RETURNING *
               """,
               [
                 id,
                 user_id,
                 media_url,
                 media_type,
                 caption,
                 privacy,
                 expires_at,
                 if(media_key == "", do: nil, else: media_key)
               ]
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
           "DELETE FROM anticeil_stories WHERE id = $1 AND user_id = $2 RETURNING media_key",
           [to_string(story_id), user_id]
         ) do
      {:ok, [row | _]} ->
        delete_media(row["media_key"])
        :ok

      _ ->
        {:error, :not_found}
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

  def react(user_id, story_id, emoji) do
    ensure_table()
    emoji = emoji |> to_string() |> String.trim()

    cond do
      emoji == "" or String.length(emoji) > 16 ->
        {:error, "Reaksi tidak valid."}

      not visible?(user_id, story_id) ->
        {:error, :not_found}

      true ->
        Db.query(
          "INSERT INTO anticeil_story_reactions (story_id, user_id, emoji) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING",
          [to_string(story_id), user_id, emoji]
        )

        :ok
    end
  end

  def unreact(user_id, story_id, emoji) do
    ensure_table()

    Db.query(
      "DELETE FROM anticeil_story_reactions WHERE story_id = $1 AND user_id = $2 AND emoji = $3",
      [to_string(story_id), user_id, to_string(emoji)]
    )

    :ok
  end

  defp attach_reactions([], _viewer_id), do: []

  defp attach_reactions(stories, viewer_id) do
    ids = Enum.map(stories, & &1["id"])

    case Db.query(
           """
           SELECT story_id, emoji, COUNT(*) AS count, BOOL_OR(user_id = $2) AS mine
           FROM anticeil_story_reactions
           WHERE story_id = ANY($1)
           GROUP BY story_id, emoji
           """,
           [ids, viewer_id]
         ) do
      {:ok, rows} ->
        by_story = Enum.group_by(rows, & &1["story_id"])
        reaction_users = reaction_users_by_story(stories, viewer_id)

        Enum.map(stories, fn story ->
          reactions =
            (by_story[story["id"]] || [])
            |> Enum.map(fn row ->
              %{
                "emoji" => row["emoji"],
                "count" => to_count(row["count"]),
                "mine" => row["mine"] == true
              }
            end)

          story
          |> Map.put("reactions", reactions)
          |> Map.put("reactionUsers", reaction_users[story["id"]] || [])
        end)

      _ ->
        Enum.map(stories, &Map.put(&1, "reactions", []))
    end
  end

  defp reaction_users_by_story(stories, viewer_id) do
    own_ids =
      stories
      |> Enum.filter(&(&1["userId"] == viewer_id))
      |> Enum.map(& &1["id"])

    if own_ids == [] do
      %{}
    else
      case Db.query(
             """
             SELECT story_id, user_id, emoji, created_at
             FROM anticeil_story_reactions
             WHERE story_id = ANY($1)
             ORDER BY created_at DESC
             """,
             [own_ids]
           ) do
        {:ok, rows} ->
          rows
          |> Enum.group_by(& &1["story_id"])
          |> Map.new(fn {story_id, entries} ->
            {story_id,
             Enum.map(entries, fn row ->
               %{
                 "userId" => row["user_id"],
                 "emoji" => row["emoji"],
                 "reactedAt" => Time.to_js_iso(row["created_at"])
               }
             end)}
          end)

        _ ->
          %{}
      end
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
    case Db.query(
           """
           DELETE FROM anticeil_stories
           WHERE id IN (
             SELECT id FROM anticeil_stories WHERE expires_at < NOW() LIMIT 50
           )
           RETURNING media_key
           """
         ) do
      {:ok, rows} -> Enum.each(rows, &delete_media(&1["media_key"]))
      _ -> :ok
    end

    Db.query(
      "DELETE FROM anticeil_story_views WHERE story_id NOT IN (SELECT id FROM anticeil_stories)"
    )
    Db.query(
      "DELETE FROM anticeil_story_reactions WHERE story_id NOT IN (SELECT id FROM anticeil_stories)"
    )
  end

  defp delete_media(nil), do: :ok
  defp delete_media(""), do: :ok

  defp delete_media(media_key) do
    Anticeil.Features.Media.Data.Repositories.MediaRepository.delete_object(media_key)

    Db.query(
      """
      UPDATE anticeil_media_objects
      SET remaining_ttl_seconds = 0,
          is_paused = FALSE,
          last_ticked_at = NOW(),
          expired_at = COALESCE(expired_at, NOW()),
          deleted_at = NOW()
      WHERE s3_key = $1
      """,
      [media_key]
    )

    :ok
  rescue
    _ -> :ok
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
