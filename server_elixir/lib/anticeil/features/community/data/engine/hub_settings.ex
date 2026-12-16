defmodule Anticeil.Features.Community.Engine.HubSettings do
  alias Anticeil.Core.{Db, Time}

  alias Anticeil.Features.Community.Engine.{Bootstrap, Hubs, KvParity, SystemMessages}
  alias Anticeil.Features.Community.Runtime.State

  alias Anticeil.Features.Community.Automod
  alias Anticeil.Features.Community.Moderation.{Permissions, Safety}

  @safety_actions [
    "AUTOMOD_BLOCK",
    "SAFETY_SETTINGS_UPDATED",
    "RAID_ALERT",
    "INVITES_PAUSED",
    "INVITES_RESUMED",
    "MEMBER_WARN",
    "MODERATOR_WARN",
    "MESSAGE_REPORTED",
    "REPORT_RESOLVED",
    "MEMBER_TIMEOUT",
    "MEMBER_BAN",
    "MEMBER_PRUNE"
  ]

  def test_engagement_system_message(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()
    kind = if body["kind"] in ["boost", "tips"], do: body["kind"], else: "welcome"
    hub = Hubs.load_hub_record_by_id(hub_id)

    if is_nil(hub) do
      {:error, 404, %{message: "Colony tidak ditemukan"}}
    else
      profile = Anticeil.Features.Community.Engine.Users.get_profile(caller_id)
      actor_name = profile["name"] || "Admin Colony"

      message =
        SystemMessages.dispatch_colony_system_message(%{
          hub: hub,
          kind: kind,
          actorId: caller_id || "system",
          actorName: actor_name,
          actorAvatar: profile["avatarUrl"],
          boostsCount: hub["boostsCount"] || 1,
          boostTier: hub["boostTier"] || 1,
          explicitChannelId: body["systemChannelId"] || nil,
          force: if(body["force"] != nil, do: body["force"] == true, else: true)
        })

      if is_nil(message) do
        {:error, 400, %{message: "Tidak ada saluran teks tujuan untuk mengirim pesan sistem."}}
      else
        {:ok, 201, %{success: true, message: message}}
      end
    end
  end

  def get_onboarding(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query("SELECT onboarding FROM anticeil_community_hubs WHERE id = $1", [hub_id]) do
        {:ok, [row | _]} ->
          if row["onboarding"], do: parse_json(row["onboarding"], nil), else: nil

        _ ->
          nil
      end

    from_db || Anticeil.Core.Kv.get("colony_onboarding_#{hub_id}", nil) ||
      case Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id)) do
        nil -> %{"enabled" => false}
        hub -> hub["onboarding"] || %{"enabled" => false}
      end
  end

  def update_onboarding(caller_id, hub_id, onboarding) do
    case Permissions.assert_colony_manager(hub_id, caller_id) do
      :ok -> do_update_onboarding(caller_id, hub_id, onboarding)
      {:error, _status, _body} = error -> error
    end
  end

  defp do_update_onboarding(caller_id, hub_id, onboarding) do
    Bootstrap.ensure_tables()
    onboarding = if is_map(onboarding), do: onboarding, else: %{}

    Db.query(
      "UPDATE anticeil_community_hubs SET onboarding = $1, updated_at = NOW() WHERE id = $2",
      [
        Jason.encode!(onboarding),
        hub_id
      ]
    )

    State.update(:memory_hubs, fn hubs ->
      Enum.map(hubs || [], fn hub ->
        if is_map(hub) and hub["id"] == hub_id,
          do: Map.put(hub, "onboarding", onboarding),
          else: hub
      end)
    end)

    Anticeil.Core.Kv.set("colony_onboarding_#{hub_id}", onboarding)
    KvParity.persist_core_store_kv("hubs", State.get(:memory_hubs))

    questions_count =
      if is_list(onboarding["questions"]), do: length(onboarding["questions"]), else: 0

    Anticeil.Features.Community.Audit.action(
      caller_id,
      hub_id,
      "ONBOARDING_UPDATED",
      Anticeil.Features.Community.Runtime.get_colony_meta(hub_id).name,
      %{
        "_targetId" => hub_id,
        "questionsCount" => questions_count,
        "enabled" => onboarding["enabled"] == true
      }
    )

    updated_hub = Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id))

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_ONBOARDING_UPDATED", %{
      "hubId" => hub_id,
      "onboarding" => onboarding
    })

    if updated_hub do
      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", updated_hub)
    end

    {:ok, %{success: true, onboarding: onboarding}}
  end

  def complete_onboarding(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()
    caller = to_string(caller_id || "") |> String.trim()
    user_id = if caller == "", do: body["userId"] || "guest", else: caller
    user_name = onboarding_user_name(user_id, body["userName"])
    answers = body["answers"]
    agreed_rules = body["agreedRules"]

    Anticeil.Core.Kv.set("colony_onboarded_#{hub_id}_#{user_id}", %{
      "userId" => user_id,
      "userName" => user_name,
      "answers" => answers,
      "agreedRules" => agreed_rules,
      "completedAt" => Time.now_iso()
    })

    Anticeil.Features.Community.Audit.action(
      caller_id,
      hub_id,
      "MEMBER_ONBOARDED",
      user_name,
      %{
        "_targetId" => user_id,
        "answers" => answers,
        "agreedRules" => agreed_rules
      }
    )

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_MEMBER_ONBOARDED", %{
      "hubId" => hub_id,
      "userId" => user_id,
      "userName" => user_name,
      "answers" => answers
    })

    {:ok, %{success: true, message: "Onboarding completed successfully"}}
  end

  defp onboarding_user_name(user_id, fallback_name) do
    profile = Anticeil.Core.Users.get_db_user_profile(user_id)

    name =
      if is_map(profile) do
        profile[:name] || profile["name"] || profile[:displayName] || profile["displayName"]
      end

    case to_string(name || "") |> String.trim() do
      "" -> fallback_name || "Member"
      trimmed -> trimmed
    end
  end

  def get_safety(hub_id) do
    Bootstrap.ensure_tables()
    Safety.load_colony_safety_context(hub_id, nil).safety
  end

  def update_safety(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
           require_2fa_check: true
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        previous = Safety.load_colony_safety_context(hub_id, nil)
        safety_payload = Safety.normalize_safety_settings(body)

        Db.query(
          "UPDATE anticeil_community_hubs SET safety_settings = $1, updated_at = NOW() WHERE id = $2",
          [
            Jason.encode!(safety_payload),
            hub_id
          ]
        )

        State.update(:memory_hubs, fn hubs ->
          Enum.map(hubs || [], fn hub ->
            if is_map(hub) and hub["id"] == hub_id,
              do: Map.put(hub, "safetySettings", safety_payload),
              else: hub
          end)
        end)

        Anticeil.Core.Kv.set("colony_safety_#{hub_id}", safety_payload)
        KvParity.persist_core_store_kv("hubs", State.get(:memory_hubs))

        %{changes: changes, summaryFields: summary_fields} =
          Safety.build_safety_update_changes(previous.safety, safety_payload)

        Anticeil.Features.Community.Audit.action(
          caller_id,
          hub_id,
          "SAFETY_SETTINGS_UPDATED",
          Anticeil.Features.Community.Runtime.get_colony_meta(hub_id).name,
          %{
            "_targetId" => hub_id,
            "changes" => changes,
            "summaryFields" => summary_fields,
            "captchaOnJoin" => safety_payload.raidProtection.captchaOnJoin,
            "raidAlerts" => safety_payload.raidProtection.raidAlerts,
            "autoPauseInvites" => safety_payload.raidProtection.autoPauseInvites,
            "customKeywordsCount" => length(safety_payload.autoMod.customBlocklist),
            "require2faModeration" => safety_payload.permissions.require2faModeration
          }
        )

        Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_SAFETY_UPDATED", %{
          "hubId" => hub_id,
          "safetySettings" => safety_payload
        })

        {:ok, safety_payload}
    end
  end

  def test_automod(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony") do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        decision =
          Automod.evaluate_colony_safety_content(hub_id, %{
            hubId: hub_id,
            channelId: body["channelId"],
            senderId: "simulator_member",
            senderName: "Simulasi Anggota",
            senderRole: body["senderRole"] || "member",
            content: to_string(body["content"] || ""),
            attachments: if(is_list(body["attachments"]), do: body["attachments"], else: []),
            draftSafety: body["draftSafety"],
            dryRun: true
          })

        if decision.allowed do
          {:ok, %{allowed: true}}
        else
          {:ok,
           %{
             allowed: false,
             rule: decision[:rule],
             matchedKeyword: decision[:matchedKeyword],
             reason: decision.message
           }}
        end
    end
  end

  def get_safety_incidents(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query(
             """
             SELECT * FROM anticeil_community_audit_log
             WHERE hub_id = $1 AND action = ANY($2::text[])
             ORDER BY created_at DESC
             LIMIT 100
             """,
             [hub_id, @safety_actions]
           ) do
        {:ok, rows} -> Enum.map(rows, &map_audit_row/1)
        _ -> nil
      end

    case from_db do
      nil ->
        Anticeil.Core.Kv.get("colony_audit_log_#{hub_id}", [])
        |> List.wrap()
        |> Enum.filter(&(is_map(&1) and &1["action"] in @safety_actions))
        |> Enum.take(100)

      rows ->
        rows
    end
  end

  def get_tag(hub_id) do
    Bootstrap.ensure_tables()

    from_db =
      case Db.query("SELECT server_tag FROM anticeil_community_hubs WHERE id = $1 LIMIT 1", [
             hub_id
           ]) do
        {:ok, [row | _]} ->
          case parse_json(row["server_tag"], nil) do
            %{"name" => _} = parsed -> parsed
            _ -> nil
          end

        _ ->
          nil
      end

    from_db ||
      case Anticeil.Core.Kv.get("colony_tag_#{hub_id}", nil) do
        %{"name" => _} = kv_tag -> kv_tag
        _ -> nil
      end ||
      case Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id)) do
        nil -> nil
        hub -> hub["serverTag"]
      end ||
      %{"name" => "ATLA", "badge" => "sword", "color" => "#14b8a6"}
  end

  def update_tag(caller_id, hub_id, tag_payload) do
    case Permissions.assert_colony_manager(hub_id, caller_id) do
      :ok -> do_update_tag(caller_id, hub_id, tag_payload)
      {:error, _status, _body} = error -> error
    end
  end

  defp do_update_tag(caller_id, hub_id, tag_payload) do
    Bootstrap.ensure_tables()
    tag_payload = if is_map(tag_payload), do: tag_payload, else: %{}

    Db.query(
      "UPDATE anticeil_community_hubs SET server_tag = $1, updated_at = NOW() WHERE id = $2",
      [
        Jason.encode!(tag_payload),
        hub_id
      ]
    )

    State.update(:memory_hubs, fn hubs ->
      Enum.map(hubs || [], fn hub ->
        if is_map(hub) and hub["id"] == hub_id,
          do: Map.put(hub, "serverTag", tag_payload),
          else: hub
      end)
    end)

    Anticeil.Core.Kv.set("colony_tag_#{hub_id}", tag_payload)
    KvParity.persist_core_store_kv("hubs", State.get(:memory_hubs))

    Anticeil.Features.Community.Audit.action(
      caller_id,
      hub_id,
      "SERVER_TAG_UPDATED",
      tag_payload["name"] ||
        Anticeil.Features.Community.Runtime.get_colony_meta(hub_id).name,
      %{"_targetId" => hub_id, "tag" => tag_payload["name"], "badge" => tag_payload["badge"]}
    )

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_TAG_UPDATED", %{
      "hubId" => hub_id,
      "serverTag" => tag_payload
    })

    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", %{
      "id" => hub_id,
      "serverTag" => tag_payload
    })

    {:ok, %{success: true, serverTag: tag_payload}}
  end

  defp map_audit_row(r) do
    %{
      "id" => r["id"],
      "hubId" => r["hub_id"],
      "action" => r["action"],
      "actorId" => r["actor_id"],
      "actorName" => r["actor_name"],
      "targetName" => r["target_name"],
      "details" => parse_json(r["details"], %{}),
      "createdAt" => Time.to_js_iso(r["created_at"])
    }
  end

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, fallback), do: value || fallback
end
