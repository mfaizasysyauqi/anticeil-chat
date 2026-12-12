defmodule AnticeilChatApi.Features.Family.Profile do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Family.Shared

  @tables_key {__MODULE__, :tables_ready}

  @schema """
  CREATE TABLE IF NOT EXISTS anticeil_family_profiles (
    user_id VARCHAR(128) PRIMARY KEY,
    invite_code VARCHAR(32) UNIQUE NOT NULL,
    family_tab_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    family_emails_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    last_digest_sent_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS anticeil_family_links (
    id VARCHAR(128) PRIMARY KEY,
    guardian_id VARCHAR(128) NOT NULL,
    teen_id VARCHAR(128) NOT NULL,
    initiated_by VARCHAR(128) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    screen_time_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    spending_cap_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    safeguards_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    paired_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    UNIQUE (guardian_id, teen_id)
  );
  CREATE INDEX IF NOT EXISTS idx_family_links_guardian ON anticeil_family_links(guardian_id);
  CREATE INDEX IF NOT EXISTS idx_family_links_teen ON anticeil_family_links(teen_id);
  CREATE TABLE IF NOT EXISTS anticeil_family_shared_reports (
    id VARCHAR(128) PRIMARY KEY,
    reporter_teen_id VARCHAR(128) NOT NULL,
    category VARCHAR(64) NOT NULL DEFAULT 'other',
    target_summary VARCHAR(256) NOT NULL,
    reason TEXT NOT NULL,
    share_with_guardian BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(32) NOT NULL DEFAULT 'submitted',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
  );
  CREATE INDEX IF NOT EXISTS idx_family_reports_teen ON anticeil_family_shared_reports(reporter_teen_id)
  """

  def ensure_family_tables do
    if :persistent_term.get(@tables_key, false) do
      true
    else
      case Db.exec_script(@schema) do
        {:ok, _} ->
          :persistent_term.put(@tables_key, true)
          true

        _ ->
          false
      end
    end
  end

  def ensure_family_profile(user_id) do
    db_ready = ensure_family_tables()
    legacy_kv = Kv.get("family_center_#{user_id}", nil)
    legacy_kv = if is_map(legacy_kv), do: legacy_kv, else: %{}
    default_code = legacy_kv["myInviteCode"] || Shared.generate_pair_code()

    db_profile =
      if db_ready do
        case Db.query("SELECT * FROM anticeil_family_profiles WHERE user_id = $1 LIMIT 1", [
               user_id
             ]) do
          {:ok, [row | _]} ->
            profile_from_row(row)

          _ ->
            tab_enabled = legacy_kv["familyTabEnabled"] != false
            emails_enabled = legacy_kv["familyEmailsEnabled"] != false

            Db.query(
              """
              INSERT INTO anticeil_family_profiles (user_id, invite_code, family_tab_enabled, family_emails_enabled)
              VALUES ($1, $2, $3, $4)
              ON CONFLICT (user_id) DO NOTHING
              """,
              [user_id, default_code, tab_enabled, emails_enabled]
            )

            if is_list(legacy_kv["connections"]) do
              Enum.each(legacy_kv["connections"], fn connection ->
                target_id = connection["targetUserId"]

                if target_id not in [nil, "", user_id] do
                  is_guardian_target = connection["role"] == "guardian"
                  guardian_id = if is_guardian_target, do: target_id, else: user_id
                  teen_id = if is_guardian_target, do: user_id, else: target_id

                  Db.query(
                    """
                    INSERT INTO anticeil_family_links (id, guardian_id, teen_id, initiated_by, status, paired_at)
                    VALUES ($1, $2, $3, $4, 'active', NOW())
                    ON CONFLICT (guardian_id, teen_id) DO NOTHING
                    """,
                    [
                      connection["id"] ||
                        "fam_mig_#{System.system_time(:millisecond)}_#{random_suffix()}",
                      guardian_id,
                      teen_id,
                      user_id
                    ]
                  )
                end
              end)
            end

            case Db.query("SELECT * FROM anticeil_family_profiles WHERE user_id = $1 LIMIT 1", [
                   user_id
                 ]) do
              {:ok, [row | _]} -> profile_from_row(row)
              _ -> nil
            end
        end
      end

    if db_profile do
      db_profile
    else
      kv_profiles = Kv.get("family_profiles_kv", %{})
      kv_profiles = if is_map(kv_profiles), do: kv_profiles, else: %{}

      case kv_profiles[user_id] do
        %{} = existing ->
          normalize_profile(existing, user_id)

        _ ->
          created = %{
            userId: user_id,
            inviteCode: default_code,
            familyTabEnabled: legacy_kv["familyTabEnabled"] != false,
            familyEmailsEnabled: legacy_kv["familyEmailsEnabled"] != false,
            lastDigestSentAt: nil
          }

          Kv.set("family_profiles_kv", Map.put(kv_profiles, user_id, created))

          Kv.set("family_invite_code_#{created.inviteCode}", %{
            "userId" => user_id,
            "updatedAt" => Time.now_iso()
          })

          created
      end
    end
  end

  def regenerate_family_invite_code(user_id) do
    db_ready = ensure_family_tables()
    ensure_family_profile(user_id)
    new_code = Shared.generate_pair_code()

    if db_ready do
      Db.query(
        "UPDATE anticeil_family_profiles SET invite_code = $2, updated_at = NOW() WHERE user_id = $1",
        [
          user_id,
          new_code
        ]
      )
    end

    kv_profiles = Kv.get("family_profiles_kv", %{})
    kv_profiles = if is_map(kv_profiles), do: kv_profiles, else: %{}

    if kv_profiles[user_id] do
      updated =
        kv_profiles
        |> Map.put(
          user_id,
          Map.put(normalize_profile(kv_profiles[user_id], user_id), :inviteCode, new_code)
        )

      Kv.set("family_profiles_kv", updated)
    end

    Kv.set("family_invite_code_#{new_code}", %{"userId" => user_id, "updatedAt" => Time.now_iso()})

    new_code
  end

  def update_family_profile_settings(user_id, patch) do
    db_ready = ensure_family_tables()
    current = ensure_family_profile(user_id)

    next =
      current
      |> then(fn profile ->
        if is_boolean(patch[:familyTabEnabled]),
          do: Map.put(profile, :familyTabEnabled, patch[:familyTabEnabled]),
          else: profile
      end)
      |> then(fn profile ->
        if is_boolean(patch[:familyEmailsEnabled]),
          do: Map.put(profile, :familyEmailsEnabled, patch[:familyEmailsEnabled]),
          else: profile
      end)

    if db_ready do
      Db.query(
        """
        UPDATE anticeil_family_profiles
        SET family_tab_enabled = $2, family_emails_enabled = $3, updated_at = NOW()
        WHERE user_id = $1
        """,
        [user_id, next.familyTabEnabled, next.familyEmailsEnabled]
      )
    end

    kv_profiles = Kv.get("family_profiles_kv", %{})
    kv_profiles = if is_map(kv_profiles), do: kv_profiles, else: %{}
    Kv.set("family_profiles_kv", Map.put(kv_profiles, user_id, next))
    next
  end

  def push_family_notification(opts) do
    id = "notif_#{System.system_time(:millisecond)}_#{random_suffix()}"
    now_iso = Time.now_iso()

    db_result =
      Db.query(
        """
        INSERT INTO anticeil_notifications
          (id, user_id, actor_id, actor_name, actor_avatar, type, title, summary, is_read, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, NOW())
        """,
        [
          id,
          opts[:userId],
          opts[:actorId],
          opts[:actorName],
          opts[:actorAvatar] || nil,
          opts[:type],
          opts[:title],
          opts[:summary]
        ]
      )

    case db_result do
      {:ok, _} ->
        :ok

      _ ->
        existing = Kv.get("notifications_kv_#{opts[:userId]}", [])
        existing = if is_list(existing), do: Enum.take(existing, 49), else: []

        Kv.set("notifications_kv_#{opts[:userId]}", [
          %{
            "id" => id,
            "userId" => opts[:userId],
            "actorId" => opts[:actorId],
            "actorName" => opts[:actorName],
            "actorAvatar" => opts[:actorAvatar] || nil,
            "type" => opts[:type],
            "title" => opts[:title],
            "summary" => opts[:summary],
            "isRead" => false,
            "createdAt" => now_iso
          }
          | existing
        ])
    end
  end

  def profile_from_row(row) do
    %{
      userId: row["user_id"],
      inviteCode: row["invite_code"],
      familyTabEnabled: row["family_tab_enabled"] != false,
      familyEmailsEnabled: row["family_emails_enabled"] != false,
      lastDigestSentAt: row["last_digest_sent_at"] && Time.to_js_iso(row["last_digest_sent_at"])
    }
  end

  def normalize_profile(map, user_id) do
    get = fn key, default ->
      AnticeilChatApi.Features.Family.Types.get_field(map, key) || default
    end

    %{
      userId: get.(:userId, user_id),
      inviteCode: get.(:inviteCode, ""),
      familyTabEnabled: get.(:familyTabEnabled, true) != false,
      familyEmailsEnabled: get.(:familyEmailsEnabled, true) != false,
      lastDigestSentAt: get.(:lastDigestSentAt, nil)
    }
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(4) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
