defmodule Anticeil.Features.Copilot.Db do
  alias Anticeil.Core.{Db, Kv, Time}
  alias Anticeil.Features.Copilot.Types

  @tables_key {__MODULE__, :tables_ensured}

  @schema """
  CREATE TABLE IF NOT EXISTS user_copilot_wallets (
    user_id TEXT PRIMARY KEY,
    dew_balance_seconds INTEGER NOT NULL DEFAULT 0,
    warmup_seconds_used_today INTEGER NOT NULL DEFAULT 0,
    warmup_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    water_seconds_used_today INTEGER NOT NULL DEFAULT 0,
    water_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'pollen', 'nectar', 'royal')),
    device_hash TEXT,
    trial_seconds_used INTEGER NOT NULL DEFAULT 0,
    trial_cooldown_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  ALTER TABLE user_copilot_wallets ADD COLUMN IF NOT EXISTS water_seconds_used_today INTEGER NOT NULL DEFAULT 0;
  ALTER TABLE user_copilot_wallets ADD COLUMN IF NOT EXISTS water_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
  CREATE TABLE IF NOT EXISTS copilot_sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('warm_up', 'interview', 'live_dub', 'full_assist')),
    target_app TEXT NOT NULL DEFAULT 'colony_voice',
    cv_context_summary TEXT NOT NULL DEFAULT '',
    duration_seconds INTEGER NOT NULL DEFAULT 0,
    dew_deducted DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'ended', 'exhausted', 'queued')),
    device_hash TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ended_at TIMESTAMPTZ
  );
  CREATE INDEX IF NOT EXISTS idx_copilot_sessions_user_created ON copilot_sessions (user_id, created_at DESC);
  CREATE TABLE IF NOT EXISTS voice_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    provider TEXT NOT NULL CHECK (provider IN ('kokoro_preset', 'custom_clone')),
    required_tier TEXT NOT NULL DEFAULT 'free' CHECK (required_tier IN ('free', 'pollen', 'nectar', 'royal')),
    embedding_ref TEXT NOT NULL,
    owner_user_id TEXT,
    language TEXT NOT NULL DEFAULT 'en',
    description TEXT NOT NULL DEFAULT '',
    sample_text TEXT,
    sample_storage_key TEXT,
    sample_audio TEXT,
    sample_content_type TEXT,
    share_to_community BOOLEAN NOT NULL DEFAULT FALSE,
    shared_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  );
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS sample_text TEXT;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS sample_storage_key TEXT;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS sample_audio TEXT;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS sample_content_type TEXT;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS share_to_community BOOLEAN NOT NULL DEFAULT FALSE;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS shared_at TIMESTAMPTZ;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
  ALTER TABLE voice_profiles ADD COLUMN IF NOT EXISTS donation_rewarded_at TIMESTAMPTZ;
  CREATE TABLE IF NOT EXISTS copilot_device_trials (
    device_hash TEXT PRIMARY KEY,
    first_user_id TEXT NOT NULL,
    trial_seconds_used INTEGER NOT NULL DEFAULT 0,
    cooldown_until TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )
  """

  def ensure_copilot_tables do
    if :persistent_term.get(@tables_key, false) do
      :ok
    else
      case Db.exec_script(@schema) do
        {:ok, _} ->
          seed_presets()
          :persistent_term.put(@tables_key, true)
          :ok

        _ ->
          :ok
      end
    end
  end

  defp seed_presets do
    Enum.each(Types.default_kokoro_presets(), fn preset ->
      Db.query(
        """
        INSERT INTO voice_profiles (id, name, provider, required_tier, embedding_ref, owner_user_id, language, description)
        VALUES ($1, $2, $3, $4, $5, NULL, $6, $7)
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          required_tier = EXCLUDED.required_tier,
          embedding_ref = EXCLUDED.embedding_ref,
          language = EXCLUDED.language,
          description = EXCLUDED.description
        """,
        [
          preset.id,
          preset.name,
          preset.provider,
          preset.requiredTier,
          preset.embeddingRef,
          preset.language || "en",
          preset.description || ""
        ]
      )
    end)
  end

  def get_wallet_from_store(user_id) do
    ensure_copilot_tables()

    db_wallet =
      case Db.query(
             """
             SELECT user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at,
                    water_seconds_used_today, water_reset_at, plan_tier,
                    device_hash, trial_seconds_used, trial_cooldown_until, updated_at
             FROM user_copilot_wallets WHERE user_id = $1 LIMIT 1
             """,
             [user_id]
           ) do
        {:ok, [row | _]} ->
          %{
            userId: row["user_id"],
            dewBalanceSeconds: to_int(row["dew_balance_seconds"]),
            warmupSecondsUsedToday: to_int(row["warmup_seconds_used_today"]),
            warmupResetAt: Time.to_js_iso(row["warmup_reset_at"]) || Time.now_iso(),
            waterSecondsUsedToday: to_int(row["water_seconds_used_today"]),
            waterResetAt: Time.to_js_iso(row["water_reset_at"]) || Time.now_iso(),
            planTier: row["plan_tier"] || "free",
            deviceHash: row["device_hash"] || nil,
            trialSecondsUsed: to_int(row["trial_seconds_used"]),
            trialCooldownUntil: Time.to_js_iso(row["trial_cooldown_until"]),
            updatedAt: Time.to_js_iso(row["updated_at"]) || Time.now_iso()
          }

        _ ->
          nil
      end

    db_wallet || normalize_wallet(Kv.get("copilot_wallet_#{user_id}", nil), user_id)
  end

  def save_wallet_to_store(wallet) do
    ensure_copilot_tables()

    result =
      Db.query(
        """
        INSERT INTO user_copilot_wallets (
          user_id, dew_balance_seconds, warmup_seconds_used_today, warmup_reset_at,
          water_seconds_used_today, water_reset_at,
          plan_tier, device_hash, trial_seconds_used, trial_cooldown_until, updated_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          dew_balance_seconds = EXCLUDED.dew_balance_seconds,
          warmup_seconds_used_today = EXCLUDED.warmup_seconds_used_today,
          warmup_reset_at = EXCLUDED.warmup_reset_at,
          water_seconds_used_today = EXCLUDED.water_seconds_used_today,
          water_reset_at = EXCLUDED.water_reset_at,
          plan_tier = EXCLUDED.plan_tier,
          device_hash = COALESCE(EXCLUDED.device_hash, user_copilot_wallets.device_hash),
          trial_seconds_used = EXCLUDED.trial_seconds_used,
          trial_cooldown_until = EXCLUDED.trial_cooldown_until,
          updated_at = NOW()
        """,
        [
          wallet.userId,
          max(0, round(wallet.dewBalanceSeconds)),
          max(0, round(wallet.warmupSecondsUsedToday)),
          to_db_time(wallet.warmupResetAt),
          max(0, round(wallet.waterSecondsUsedToday)),
          to_db_time(wallet.waterResetAt),
          wallet.planTier,
          wallet[:deviceHash] || nil,
          max(0, round(wallet.trialSecondsUsed)),
          to_db_time(wallet[:trialCooldownUntil])
        ]
      )

    _ = result
    Kv.set("copilot_wallet_#{wallet.userId}", wallet)
    wallet
  end

  def upsert_copilot_session(session) do
    ensure_copilot_tables()

    Db.query(
      """
      INSERT INTO copilot_sessions (
        id, user_id, mode, target_app, cv_context_summary, duration_seconds, dew_deducted, status, device_hash, created_at, ended_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      ON CONFLICT (id) DO UPDATE SET
        mode = EXCLUDED.mode,
        target_app = EXCLUDED.target_app,
        cv_context_summary = EXCLUDED.cv_context_summary,
        duration_seconds = EXCLUDED.duration_seconds,
        dew_deducted = EXCLUDED.dew_deducted,
        status = EXCLUDED.status,
        ended_at = EXCLUDED.ended_at
      """,
      [
        session.id,
        session.userId,
        session.mode,
        session.targetApp,
        session.cvContextSummary,
        max(0, round(session.durationSeconds)),
        session.dewDeducted || 0,
        session.status,
        session[:deviceHash] || nil,
        to_db_time(session.createdAt),
        to_db_time(session[:endedAt])
      ]
    )

    Kv.set("copilot_session_#{session.id}", session)
    session
  end

  def get_copilot_session(session_id) do
    ensure_copilot_tables()

    db_session =
      case Db.query(
             """
             SELECT id, user_id, mode, target_app, cv_context_summary, duration_seconds, dew_deducted, status, device_hash, created_at, ended_at
             FROM copilot_sessions WHERE id = $1 LIMIT 1
             """,
             [session_id]
           ) do
        {:ok, [row | _]} ->
          %{
            id: row["id"],
            userId: row["user_id"],
            mode: row["mode"],
            targetApp: row["target_app"],
            cvContextSummary: row["cv_context_summary"] || "",
            durationSeconds: to_int(row["duration_seconds"]),
            dewDeducted: to_float(row["dew_deducted"]),
            status: row["status"],
            deviceHash: row["device_hash"] || nil,
            createdAt: Time.to_js_iso(row["created_at"]) || Time.now_iso(),
            endedAt: Time.to_js_iso(row["ended_at"])
          }

        _ ->
          nil
      end

    db_session || normalize_session(Kv.get("copilot_session_#{session_id}", nil), session_id)
  end

  def list_voice_profiles_for_user(user_id) do
    ensure_copilot_tables()

    db_voices =
      case Db.query(
             """
             SELECT id, name, provider, required_tier, embedding_ref, owner_user_id, language, description, share_to_community, expires_at, created_at
             FROM voice_profiles
             WHERE (owner_user_id IS NULL OR owner_user_id = $1 OR share_to_community = TRUE)
               AND (expires_at IS NULL OR expires_at > NOW())
             ORDER BY provider ASC, created_at ASC
             """,
             [user_id]
           ) do
        {:ok, rows} when rows != [] ->
          Enum.map(rows, fn r ->
            %{
              id: r["id"],
              name: r["name"],
              provider: r["provider"],
              requiredTier:
                if(r["provider"] == "kokoro_preset", do: "free", else: r["required_tier"]),
              embeddingRef: r["embedding_ref"],
              ownerUserId: r["owner_user_id"] || nil,
              language: r["language"] || "en",
              description: r["description"] || "",
              shareToCommunity: r["share_to_community"] == true,
              expiresAt: Time.to_js_iso(r["expires_at"]),
              createdAt: Time.to_js_iso(r["created_at"])
            }
          end)

        _ ->
          nil
      end

    if db_voices do
      db_voices
    else
      custom = Kv.get("copilot_custom_voices_#{user_id}", [])
      Types.default_kokoro_presets() ++ if is_list(custom), do: custom, else: []
    end
  end

  def fetch_voice_profile_sample(embedding_ref) do
    ref = embedding_ref |> to_string() |> String.trim()

    if ref == "" do
      nil
    else
      ensure_copilot_tables()

      case Db.query(
             """
             SELECT sample_audio, sample_content_type
             FROM voice_profiles
             WHERE embedding_ref = $1
             LIMIT 1
             """,
             [ref]
           ) do
        {:ok, [row | _]} ->
          audio = row["sample_audio"]

          if is_binary(audio) and audio != "" do
            %{
              audioBase64: audio,
              contentType: row["sample_content_type"] || "audio/webm"
            }
          else
            nil
          end

        _ ->
          nil
      end
    end
  end

  defp normalize_wallet(nil, _user_id), do: nil

  defp normalize_wallet(map, user_id) when is_map(map) do
    %{
      userId: map["userId"] || user_id,
      dewBalanceSeconds: to_int(map["dewBalanceSeconds"]),
      warmupSecondsUsedToday: to_int(map["warmupSecondsUsedToday"]),
      warmupResetAt: map["warmupResetAt"] || Time.now_iso(),
      waterSecondsUsedToday: to_int(map["waterSecondsUsedToday"]),
      waterResetAt: map["waterResetAt"] || Time.now_iso(),
      planTier: map["planTier"] || "free",
      deviceHash: map["deviceHash"],
      trialSecondsUsed: to_int(map["trialSecondsUsed"]),
      trialCooldownUntil: map["trialCooldownUntil"],
      updatedAt: map["updatedAt"] || Time.now_iso()
    }
  end

  defp normalize_session(nil, _session_id), do: nil

  defp normalize_session(map, session_id) when is_map(map) do
    %{
      id: map["id"] || session_id,
      userId: map["userId"],
      mode: map["mode"],
      targetApp: map["targetApp"],
      cvContextSummary: map["cvContextSummary"] || "",
      durationSeconds: to_int(map["durationSeconds"]),
      dewDeducted: to_float(map["dewDeducted"]),
      status: map["status"],
      deviceHash: map["deviceHash"],
      createdAt: map["createdAt"] || Time.now_iso(),
      endedAt: map["endedAt"]
    }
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

  defp to_int(%Decimal{} = value), do: Decimal.to_integer(value)
  defp to_int(_), do: 0

  defp to_float(nil), do: 0.0
  defp to_float(value) when is_number(value), do: value * 1.0

  defp to_float(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0.0
    end
  end

  defp to_float(%Decimal{} = value), do: Decimal.to_float(value)
  defp to_float(_), do: 0.0

  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end
end
