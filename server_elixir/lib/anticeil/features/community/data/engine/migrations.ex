defmodule Anticeil.Features.Community.Engine.Migrations do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Boost.Ledger
  alias Anticeil.Features.Community.Runtime.State

  @alter_statements [
    ~s|ALTER TABLE anticeil_community_hubs ADD COLUMN IF NOT EXISTS custom_invite_vanity VARCHAR(64)|,
    ~s|ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS inviter_id VARCHAR(128)|,
    ~s|ALTER TABLE anticeil_community_invites ADD COLUMN IF NOT EXISTS channel_id VARCHAR(128)|,
    ~s|ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_id VARCHAR(128)|,
    ~s|ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS actor_avatar TEXT|,
    ~s|ALTER TABLE anticeil_community_audit_log ADD COLUMN IF NOT EXISTS target_id VARCHAR(128)|,
    ~s|ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS message_id VARCHAR(128)|,
    ~s|ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS hub_name VARCHAR(256)|,
    ~s|ALTER TABLE anticeil_notifications ADD COLUMN IF NOT EXISTS target_user_ids TEXT|,
    ~s|DELETE FROM anticeil_community_invites WHERE UPPER(code) IN ('ANTICEIL', 'KNNNLJFFM') OR id LIKE 'inv_default_%'|,
    ~s|UPDATE anticeil_community_hubs SET invite_code = NULL WHERE id = 'anticeil' AND UPPER(COALESCE(invite_code, '')) = 'ANTICEIL'|
  ]

  @unique_indexes [
    ~s|CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_invite_code_uniq ON anticeil_community_hubs (LOWER(invite_code)) WHERE invite_code IS NOT NULL AND id != 'anticeil'|,
    ~s|CREATE UNIQUE INDEX IF NOT EXISTS idx_community_hubs_vanity_uniq ON anticeil_community_hubs (LOWER(custom_invite_vanity)) WHERE custom_invite_vanity IS NOT NULL AND TRIM(custom_invite_vanity) != ''|,
    ~s|CREATE UNIQUE INDEX IF NOT EXISTS idx_community_invites_code_uniq ON anticeil_community_invites (LOWER(code))|
  ]

  @performance_indexes [
    ~s|CREATE INDEX IF NOT EXISTS idx_community_messages_channel_created ON anticeil_community_messages (channel_id, created_at)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_community_messages_sender ON anticeil_community_messages (sender_id)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_community_channels_hub ON anticeil_community_channels (hub_id)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_community_members_hub_user ON anticeil_community_members (hub_id, user_id)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_community_thread_messages_thread_created ON anticeil_community_thread_messages (thread_id, created_at)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_media_objects_message ON anticeil_media_objects (message_id)|,
    ~s|CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON anticeil_notifications (user_id, created_at DESC)|
  ]

  def ensure_tables_migrations do
    safe(fn -> seed_anticeil_hub() end)
    safe(fn -> run_alter_statements() end)
    safe(fn -> regenerate_invite_codes() end)
    safe(fn -> create_unique_indexes() end)
    safe(fn -> create_performance_indexes() end)
    safe(fn -> seed_missing_channels() end)
    safe(fn -> backfill_platform_ids() end)
    safe(fn -> Ledger.ensure_schema() end)

    State.put(:db_ready, true)
    :ok
  end

  defp seed_anticeil_hub do
    case Db.query("SELECT count(*) as c FROM anticeil_community_hubs") do
      {:ok, [row | _]} ->
        if to_int(row["c"]) == 0 do
          Db.query("""
          INSERT INTO anticeil_community_hubs (id, name, description, icon_type, initials, invite_code, color, tags, emojis, boosts_count, boost_tier)
          VALUES ('anticeil', 'Pesan Langsung', 'Saluran pesan langsung untuk obrolan pribadi dengan rekan tim.', 'logo', 'DM', NULL, 'bg-indigo-600', '["komunitas","anticeil"]', '[{"id":"1","name":"rocket","char":"🚀"},{"id":"2","name":"fire","char":"🔥"}]', 0, 0)
          ON CONFLICT (id) DO NOTHING
          """)
        end

      _ ->
        :ok
    end
  end

  defp run_alter_statements do
    Enum.each(@alter_statements, fn statement -> Db.query(statement) end)
  end

  defp regenerate_invite_codes do
    seen =
      Db.query("SELECT id, code FROM anticeil_community_invites ORDER BY created_at ASC, id ASC")
      |> case do
        {:ok, rows} ->
          Enum.reduce(rows, MapSet.new(State.reserved_invite_codes()), fn invite, seen ->
            lower = invite["code"] |> to_string() |> String.trim() |> String.downcase()

            if lower == "" or MapSet.member?(seen, lower) do
              fresh = State.generate_unique_invite_code(seen)

              Db.query("UPDATE anticeil_community_invites SET code = $1 WHERE id = $2", [
                fresh,
                invite["id"]
              ])

              MapSet.put(seen, String.downcase(fresh))
            else
              MapSet.put(seen, lower)
            end
          end)

        _ ->
          MapSet.new(State.reserved_invite_codes())
      end

    case Db.query(
           "SELECT id, invite_code, custom_invite_vanity FROM anticeil_community_hubs WHERE id != 'anticeil' ORDER BY created_at ASC, id ASC"
         ) do
      {:ok, hubs} ->
        Enum.reduce(hubs, seen, fn hub, seen ->
          lower = hub["invite_code"] |> to_string() |> String.trim() |> String.downcase()

          seen =
            if lower == "" or MapSet.member?(seen, lower) do
              fresh = State.generate_unique_invite_code(seen)

              Db.query("UPDATE anticeil_community_hubs SET invite_code = $1 WHERE id = $2", [
                fresh,
                hub["id"]
              ])

              MapSet.put(seen, String.downcase(fresh))
            else
              MapSet.put(seen, lower)
            end

          vanity_lower =
            hub["custom_invite_vanity"] |> to_string() |> String.trim() |> String.downcase()

          cond do
            vanity_lower != "" and MapSet.member?(seen, vanity_lower) ->
              Db.query(
                "UPDATE anticeil_community_hubs SET custom_invite_vanity = NULL WHERE id = $1",
                [hub["id"]]
              )

              seen

            vanity_lower != "" ->
              MapSet.put(seen, vanity_lower)

            true ->
              seen
          end
        end)

      _ ->
        seen
    end
  end

  defp create_unique_indexes do
    Enum.each(@unique_indexes, fn statement -> Db.query(statement) end)
  end

  defp create_performance_indexes do
    Enum.each(@performance_indexes, fn statement -> Db.query(statement) end)
  end

  defp seed_missing_channels do
    hubs =
      case Db.query("SELECT id, name, platform_id FROM anticeil_community_hubs WHERE id != $1", [
             "anticeil"
           ]) do
        {:ok, rows} -> rows
        _ -> []
      end

    Enum.each(hubs, fn hub ->
      types =
        case Db.query("SELECT type FROM anticeil_community_channels WHERE hub_id = $1", [
               hub["id"]
             ]) do
          {:ok, rows} -> Enum.map(rows, &(&1["type"] || "text"))
          _ -> []
        end

      platform_id = hub["platform_id"] || State.resolve_platform_id(nil, %{}, %{}, %{})

      if "voice" not in types do
        Db.query(
          "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
          [
            generated_channel_id("voice"),
            "General Voice",
            "Saluran suara dan video",
            "CHANNELS",
            hub["id"],
            false,
            platform_id,
            "voice",
            false
          ]
        )
      end

      if "forum" not in types do
        Db.query(
          "INSERT INTO anticeil_community_channels (id, name, description, category, hub_id, is_direct_message, platform_id, type, is_private) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) ON CONFLICT (id) DO NOTHING",
          [
            generated_channel_id("forum"),
            "forum-diskusi",
            "Ruang diskusi terorganisir",
            "CHANNELS",
            hub["id"],
            false,
            platform_id,
            "forum",
            false
          ]
        )
      end
    end)
  end

  defp backfill_platform_ids do
    default_platform = State.resolve_platform_id(nil, %{}, %{}, %{})

    Db.query(
      "UPDATE anticeil_community_channels SET platform_id = $1 WHERE platform_id IS NULL",
      [default_platform]
    )

    Db.query("UPDATE anticeil_community_hubs SET platform_id = $1 WHERE platform_id IS NULL", [
      default_platform
    ])
  end

  defp generated_channel_id(kind) do
    "ch-#{System.system_time(:millisecond) |> Integer.to_string(36)}-#{kind}-#{random_suffix()}"
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  defp safe(fun) do
    fun.()
  rescue
    _ -> :ok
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

  defp to_int(_), do: 0
end
