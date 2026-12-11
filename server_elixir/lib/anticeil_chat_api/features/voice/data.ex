defmodule AnticeilChatApi.Features.Voice.Data do
  alias AnticeilChatApi.Core.{Db, Kv, Time}

  @tables_key {__MODULE__, :tables_ready}

  @schema """
  CREATE TABLE IF NOT EXISTS anticeil_atlas_dub_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    channel_id TEXT NOT NULL DEFAULT 'standalone',
    source_lang TEXT NOT NULL,
    target_lang TEXT NOT NULL,
    source_text TEXT NOT NULL,
    translated_text TEXT NOT NULL,
    speaker_name TEXT,
    tts_engine TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_atlas_dub_user_channel
    ON anticeil_atlas_dub_entries (user_id, channel_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS anticeil_atlas_interview_entries (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    channel_id TEXT NOT NULL DEFAULT 'standalone',
    speaker TEXT NOT NULL DEFAULT 'Interviewer',
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    role_title TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_atlas_interview_user_channel
    ON anticeil_atlas_interview_entries (user_id, channel_id, created_at DESC)
  """

  def ensure_atlas_voice_tables do
    if :persistent_term.get(@tables_key, false) do
      :ok
    else
      case Db.exec_script(@schema) do
        {:ok, _} ->
          :persistent_term.put(@tables_key, true)
          :ok

        _ ->
          :ok
      end
    end
  end

  def list_dub_entries(user_id, channel_id \\ nil) do
    ensure_atlas_voice_tables()

    result =
      if channel_id do
        Db.query(
          """
          SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
          FROM anticeil_atlas_dub_entries
          WHERE user_id = $1 AND channel_id = $2
          ORDER BY created_at DESC LIMIT 100
          """,
          [user_id, channel_id]
        )
      else
        Db.query(
          """
          SELECT id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at
          FROM anticeil_atlas_dub_entries
          WHERE user_id = $1
          ORDER BY created_at DESC LIMIT 100
          """,
          [user_id]
        )
      end

    case result do
      {:ok, rows} ->
        Enum.map(rows, fn row ->
          %{
            id: row["id"],
            userId: row["user_id"],
            channelId: row["channel_id"],
            sourceLang: row["source_lang"],
            targetLang: row["target_lang"],
            sourceText: row["source_text"],
            translatedText: row["translated_text"],
            speakerName: row["speaker_name"] || nil,
            ttsEngine: row["tts_engine"] || nil,
            createdAt: Time.to_js_iso(row["created_at"])
          }
        end)

      _ ->
        list = Kv.get("atlas_dub_history_#{user_id}", [])
        list = if is_list(list), do: list, else: []

        filtered =
          if channel_id, do: Enum.filter(list, &(&1[:channelId] == channel_id)), else: list

        Enum.take(filtered, 100)
    end
  end

  def insert_dub_entry(entry) do
    ensure_atlas_voice_tables()

    result =
      Db.query(
        """
        INSERT INTO anticeil_atlas_dub_entries
          (id, user_id, channel_id, source_lang, target_lang, source_text, translated_text, speaker_name, tts_engine, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT (id) DO NOTHING
        """,
        [
          entry.id,
          entry.userId,
          entry.channelId,
          entry.sourceLang,
          entry.targetLang,
          entry.sourceText,
          entry.translatedText,
          entry[:speakerName] || nil,
          entry[:ttsEngine] || nil,
          Time.parse_ms(entry.createdAt) |> DateTime.from_unix!(:millisecond)
        ]
      )

    case result do
      {:ok, _} ->
        :ok

      _ ->
        existing = Kv.get("atlas_dub_history_#{entry.userId}", [])
        existing = if is_list(existing), do: existing, else: []
        next = [entry | Enum.reject(existing, &(&1[:id] == entry.id))] |> Enum.take(200)
        Kv.set("atlas_dub_history_#{entry.userId}", next)
    end
  end

  def remove_dub_entry(user_id, id \\ nil, channel_id \\ nil) do
    ensure_atlas_voice_tables()

    result =
      cond do
        id ->
          Db.query("DELETE FROM anticeil_atlas_dub_entries WHERE id = $1 AND user_id = $2", [
            id,
            user_id
          ])

        channel_id ->
          Db.query(
            "DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1 AND channel_id = $2",
            [user_id, channel_id]
          )

        true ->
          Db.query("DELETE FROM anticeil_atlas_dub_entries WHERE user_id = $1", [user_id])
      end

    case result do
      {:ok, _} ->
        :ok

      _ ->
        existing = Kv.get("atlas_dub_history_#{user_id}", [])
        existing = if is_list(existing), do: existing, else: []

        next =
          cond do
            id -> Enum.reject(existing, &(&1[:id] == id))
            channel_id -> Enum.reject(existing, &(&1[:channelId] == channel_id))
            true -> []
          end

        Kv.set("atlas_dub_history_#{user_id}", next)
    end
  end

  def list_interview_entries(user_id, channel_id \\ nil) do
    ensure_atlas_voice_tables()

    result =
      if channel_id do
        Db.query(
          """
          SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
          FROM anticeil_atlas_interview_entries
          WHERE user_id = $1 AND channel_id = $2
          ORDER BY created_at DESC LIMIT 100
          """,
          [user_id, channel_id]
        )
      else
        Db.query(
          """
          SELECT id, user_id, channel_id, speaker, question, answer, role_title, created_at
          FROM anticeil_atlas_interview_entries
          WHERE user_id = $1
          ORDER BY created_at DESC LIMIT 100
          """,
          [user_id]
        )
      end

    case result do
      {:ok, rows} ->
        Enum.map(rows, fn row ->
          %{
            id: row["id"],
            userId: row["user_id"],
            channelId: row["channel_id"],
            speaker: if(row["speaker"] == "Kandidat", do: "Kandidat", else: "Interviewer"),
            question: row["question"],
            answer: row["answer"],
            roleTitle: row["role_title"] || nil,
            createdAt: Time.to_js_iso(row["created_at"])
          }
        end)

      _ ->
        list = Kv.get("atlas_interview_history_#{user_id}", [])
        list = if is_list(list), do: list, else: []

        filtered =
          if channel_id, do: Enum.filter(list, &(&1[:channelId] == channel_id)), else: list

        Enum.take(filtered, 100)
    end
  end

  def insert_interview_entry(entry) do
    ensure_atlas_voice_tables()

    result =
      Db.query(
        """
        INSERT INTO anticeil_atlas_interview_entries
          (id, user_id, channel_id, speaker, question, answer, role_title, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (id) DO NOTHING
        """,
        [
          entry.id,
          entry.userId,
          entry.channelId,
          entry.speaker,
          entry.question,
          entry.answer,
          entry[:roleTitle] || nil,
          Time.parse_ms(entry.createdAt) |> DateTime.from_unix!(:millisecond)
        ]
      )

    case result do
      {:ok, _} ->
        :ok

      _ ->
        existing = Kv.get("atlas_interview_history_#{entry.userId}", [])
        existing = if is_list(existing), do: existing, else: []
        next = [entry | Enum.reject(existing, &(&1[:id] == entry.id))] |> Enum.take(200)
        Kv.set("atlas_interview_history_#{entry.userId}", next)
    end
  end

  def remove_interview_entry(user_id, id \\ nil, channel_id \\ nil) do
    ensure_atlas_voice_tables()

    result =
      cond do
        id ->
          Db.query(
            "DELETE FROM anticeil_atlas_interview_entries WHERE id = $1 AND user_id = $2",
            [id, user_id]
          )

        channel_id ->
          Db.query(
            "DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1 AND channel_id = $2",
            [
              user_id,
              channel_id
            ]
          )

        true ->
          Db.query("DELETE FROM anticeil_atlas_interview_entries WHERE user_id = $1", [user_id])
      end

    case result do
      {:ok, _} ->
        :ok

      _ ->
        existing = Kv.get("atlas_interview_history_#{user_id}", [])
        existing = if is_list(existing), do: existing, else: []

        next =
          cond do
            id -> Enum.reject(existing, &(&1[:id] == id))
            channel_id -> Enum.reject(existing, &(&1[:channelId] == channel_id))
            true -> []
          end

        Kv.set("atlas_interview_history_#{user_id}", next)
    end
  end
end
