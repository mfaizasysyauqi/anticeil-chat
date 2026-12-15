defmodule Anticeil.Features.Community.Engine.HubUpdate do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Billing.Plans
  alias Anticeil.Features.Community.Audit
  alias Anticeil.Features.Community.Engine.{Bootstrap, Hubs, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Community.Moderation.Permissions

  alias Anticeil.Features.Community.Engine.HubUpdate.{Diff, Sql, Values}

  def update_hub(caller_id, hub_id, body) do
    Bootstrap.ensure_tables()

    require_2fa = Map.has_key?(body, "safetySettings")

    case Permissions.assert_colony_moderation_permission(hub_id, caller_id, "manage_colony",
           require_2fa_check: require_2fa
         ) do
      {:error, error} ->
        {:error, error.status, %{error: error.error, message: error.message}}

      {:ok, _} ->
        do_update_hub(caller_id, hub_id, body)
    end
  end

  defp do_update_hub(caller_id, hub_id, body) do
    platform_id = State.resolve_platform_id(nil, body, %{}, %{})

    has_server_banner = Map.has_key?(body, "serverBannerUrl")
    effective_server_banner = if has_server_banner, do: body["serverBannerUrl"] || nil
    has_profile_banner = Map.has_key?(body, "bannerUrl")
    effective_profile_banner = if has_profile_banner, do: body["bannerUrl"] || nil
    invite_background_url = body["inviteBackgroundUrl"]

    derived_is_public =
      cond do
        is_boolean(body["isPublic"]) -> body["isPublic"]
        body["visibility"] == "public" -> true
        body["visibility"] == "private" -> false
        true -> nil
      end

    derived_visibility =
      cond do
        Map.has_key?(body, "visibility") -> body["visibility"]
        is_boolean(body["isPublic"]) -> if body["isPublic"], do: "public", else: "private"
        true -> nil
      end

    memory_hub = Enum.find(State.get(:memory_hubs) || [], &(is_map(&1) and &1["id"] == hub_id))

    effective_engagement_settings =
      if Map.has_key?(body, "engagementSettings") do
        existing_eng = memory_hub && memory_hub["engagementSettings"]
        incoming = Values.parse_json(body["engagementSettings"], %{})

        Hubs.normalize_engagement_settings(
          Map.merge(if(is_map(existing_eng), do: existing_eng, else: %{}), incoming)
        )
      end

    db_hub_row =
      case Db.query(
             "SELECT boost_tier, tier FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
             [hub_id]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    effective_tier =
      if is_number(body["boostTier"]),
        do: body["boostTier"],
        else:
          Values.to_int(db_hub_row && db_hub_row["boost_tier"])
          |> then(&if(&1 == 0, do: (memory_hub && memory_hub["boostTier"]) || 0, else: &1))

    effective_plan_tier =
      body["tier"] || (db_hub_row && db_hub_row["tier"]) || (memory_hub && memory_hub["tier"]) ||
        "free"

    royal_error =
      if body["tier"] == "royal" do
        current_hub_tier =
          (db_hub_row && db_hub_row["tier"]) || (memory_hub && memory_hub["tier"]) || "free"

        if current_hub_tier != "royal" do
          caller_plan = Plans.get_effective_user_plan(caller_id)
          is_admin = Anticeil.Core.Users.is_official_platform_admin?(caller_id)

          if caller_plan != "royal_enterprise" and not is_admin do
            %{
              error: "ROYAL_SUBSCRIPTION_REQUIRED",
              message: "Mengaktifkan Tier Royal memerlukan langganan Royal Enterprise aktif."
            }
          end
        end
      end

    if royal_error do
      {:error, 403, royal_error}
    else
      banner_slot_gates = [
        %{
          provided: has_profile_banner,
          val: effective_profile_banner,
          lv1_code: "BANNER_REQUIRES_BOOST_LV1",
          lv1_msg:
            "Upload gambar banner Profil Colony membutuhkan Colony Boost Level 1 (Level 0 hanya warna/gradien).",
          lv2_code: "BANNER_GIF_REQUIRES_BOOST_LV2",
          lv2_msg: "Banner animasi (GIF) pada Profil Colony membutuhkan Colony Boost Level 2."
        },
        %{
          provided: has_server_banner,
          val: effective_server_banner,
          lv1_code: "SERVER_BANNER_REQUIRES_BOOST_LV1",
          lv1_msg: "Colony Banner Background membutuhkan Colony Boost Level 1.",
          lv2_code: "SERVER_BANNER_GIF_REQUIRES_BOOST_LV2",
          lv2_msg: "Animasi GIF untuk Colony Banner Background membutuhkan Colony Boost Level 2."
        },
        %{
          provided: Map.has_key?(body, "inviteBackgroundUrl"),
          val: invite_background_url || nil,
          lv1_code: "INVITE_BG_REQUIRES_BOOST_LV1",
          lv1_msg: "Latar Belakang Undangan Colony membutuhkan Colony Boost Level 1.",
          lv2_code: "INVITE_BG_GIF_REQUIRES_BOOST_LV2",
          lv2_msg:
            "Animasi GIF untuk Latar Belakang Undangan Colony membutuhkan Colony Boost Level 2."
        }
      ]

      gate_error =
        Enum.find_value(banner_slot_gates, fn gate ->
          if gate.provided and gate.val do
            cond do
              effective_tier < 1 ->
                %{error: gate.lv1_code, message: gate.lv1_msg}

              State.is_animated_gif_media(gate.val) and effective_tier < 2 ->
                %{error: gate.lv2_code, message: gate.lv2_msg}

              true ->
                nil
            end
          end
        end)

      if gate_error do
        {:error, 403, gate_error}
      else
        apply_vanity_and_update(caller_id, hub_id, body, platform_id, %{
          has_server_banner: has_server_banner,
          effective_server_banner: effective_server_banner,
          has_profile_banner: has_profile_banner,
          effective_profile_banner: effective_profile_banner,
          invite_background_url: invite_background_url,
          derived_is_public: derived_is_public,
          derived_visibility: derived_visibility,
          effective_engagement_settings: effective_engagement_settings,
          effective_tier: effective_tier,
          effective_plan_tier: effective_plan_tier,
          memory_hub: memory_hub
        })
      end
    end
  end

  defp apply_vanity_and_update(caller_id, hub_id, body, platform_id, ctx) do
    vanity_error =
      if Map.has_key?(body, "customInviteVanity") do
        cleaned =
          body["customInviteVanity"]
          |> to_string()
          |> String.trim()
          |> String.downcase()
          |> String.replace(~r/[^a-z0-9-]/, "")

        cond do
          cleaned == "" ->
            nil

          ctx.effective_tier < 3 and ctx.effective_plan_tier != "royal" ->
            {:error, 403,
             %{
               error: "VANITY_REQUIRES_BOOST_LV3",
               message:
                 "Custom Vanity URL (.gg/nama) terbuka pada Colony Boost Level 3 atau Royal Enterprise."
             }}

          String.length(cleaned) < 3 or String.length(cleaned) > 32 ->
            {:error, 400,
             %{
               error: "INVALID_VANITY",
               message: "Vanity invite harus 3-32 karakter huruf, angka, atau strip (-)."
             }}

          State.is_invite_code_taken(cleaned, hub_id) ->
            {:error, 409,
             %{
               error: "INVITE_CODE_TAKEN",
               message: "Kode vanity \"#{cleaned}\" sudah digunakan colony lain."
             }}

          true ->
            nil
        end
      end

    if vanity_error do
      case vanity_error do
        {:error, status, payload} -> {:error, status, payload}
      end
    else
      normalized_vanity =
        if Map.has_key?(body, "customInviteVanity") do
          cleaned =
            body["customInviteVanity"]
            |> to_string()
            |> String.trim()
            |> String.downcase()
            |> String.replace(~r/[^a-z0-9-]/, "")

          if cleaned == "", do: nil, else: cleaned
        end

      run_hub_update(caller_id, hub_id, body, platform_id, ctx, normalized_vanity)
    end
  end

  defp run_hub_update(caller_id, hub_id, body, platform_id, ctx, normalized_vanity) do
    prev_snapshot =
      ctx.memory_hub ||
        case Db.query(
               "SELECT id, name, description, icon_url, color, tags, custom_invite_vanity, is_public, visibility FROM anticeil_community_hubs WHERE id = $1 LIMIT 1",
               [hub_id]
             ) do
          {:ok, [p | _]} ->
            %{
              "id" => p["id"],
              "name" => p["name"],
              "description" => p["description"],
              "iconUrl" => p["icon_url"],
              "color" => p["color"],
              "tags" => p["tags"],
              "customInviteVanity" => p["custom_invite_vanity"],
              "isPublic" => p["is_public"],
              "visibility" => p["visibility"]
            }

          _ ->
            nil
        end

    Sql.execute_hub_update_sql(hub_id, body, platform_id, ctx, normalized_vanity)

    update_memory_hub(hub_id, body, ctx, normalized_vanity)

    hub_diff =
      Diff.build_hub_update_changes(
        prev_snapshot,
        Map.merge(
          body,
          if(normalized_vanity != nil,
            do: %{"customInviteVanity" => normalized_vanity},
            else: %{}
          )
        )
      )

    resolved_target =
      body["name"] || (prev_snapshot && prev_snapshot["name"]) ||
        Anticeil.Features.Community.Runtime.get_colony_meta(hub_id).name

    details =
      Map.merge(
        %{"changes" => hub_diff.changes, "summaryFields" => hub_diff.summaryFields},
        if(body["name"], do: %{"name" => body["name"]}, else: %{})
      )
      |> then(fn map ->
        if normalized_vanity != nil,
          do: Map.put(map, "customInviteVanity", normalized_vanity),
          else: map
      end)

    Audit.action(
      caller_id,
      hub_id,
      "HUB_UPDATED",
      resolved_target,
      Map.put(details, "_targetId", hub_id)
    )

    updated =
      case Db.query(
             """
             SELECT h.*, (SELECT COUNT(DISTINCT mc.user_id)::int FROM anticeil_community_members mc WHERE mc.hub_id = h.id) as members_count
             FROM anticeil_community_hubs h WHERE h.id = $1 LIMIT 1
             """,
             [hub_id]
           ) do
        {:ok, [r | _]} ->
          real_count =
            if Values.to_int(r["members_count"]) > 0,
              do: Values.to_int(r["members_count"]),
              else: if(r["owner_id"], do: 1, else: 0)

          Hubs.format_hub_summary(r, real_count, "owner")

        _ ->
          nil
      end

    updated =
      updated ||
        ctx.memory_hub ||
        Hubs.format_hub_summary(
          body
          |> Map.put("id", hub_id)
          |> Map.put("customInviteVanity", normalized_vanity)
          |> Map.put("isPublic", ctx.derived_is_public)
          |> Map.put("visibility", ctx.derived_visibility),
          1,
          "owner"
        )

    if ctx.memory_hub == nil and is_map(updated) and updated["id"] do
      State.update(:memory_hubs, &(&1 ++ [updated]))
    end

    KvParity.persist_core_store_kv("hubs", State.get(:memory_hubs))
    Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_UPDATED", updated)
    {:ok, updated}
  end

  defp update_memory_hub(hub_id, body, ctx, normalized_vanity) do
    State.update(:memory_hubs, fn hubs ->
      hubs = if is_list(hubs), do: hubs, else: []

      Enum.map(hubs, fn hub ->
        if is_map(hub) and hub["id"] == hub_id do
          hub
          |> maybe_put("name", body["name"])
          |> maybe_put(
            "description",
            if(Map.has_key?(body, "description"), do: body["description"], else: nil)
          )
          |> maybe_put("color", body["color"])
          |> maybe_put(
            "iconUrl",
            if(Map.has_key?(body, "iconUrl"), do: body["iconUrl"], else: nil)
          )
          |> maybe_put(
            "serverBannerUrl",
            if(Map.has_key?(body, "serverBannerUrl"), do: body["serverBannerUrl"], else: nil)
          )
          |> maybe_put(
            "bannerUrl",
            if(Map.has_key?(body, "bannerUrl"), do: body["bannerUrl"], else: nil)
          )
          |> maybe_put(
            "inviteBackgroundUrl",
            if(Map.has_key?(body, "inviteBackgroundUrl"),
              do: body["inviteBackgroundUrl"],
              else: nil
            )
          )
          |> maybe_put(
            "showBoostProgressBar",
            if(is_boolean(body["showBoostProgressBar"]),
              do: body["showBoostProgressBar"],
              else: nil
            )
          )
          |> maybe_put(
            "customInviteVanity",
            if(Map.has_key?(body, "customInviteVanity"), do: normalized_vanity, else: nil)
          )
          |> maybe_put("tags", body["tags"])
          |> maybe_put("emojis", body["emojis"])
          |> maybe_put("stickers", body["stickers"])
          |> maybe_put("sounds", body["sounds"])
          |> maybe_put("onboarding", body["onboarding"])
          |> maybe_put("safetySettings", body["safetySettings"])
          |> maybe_put("serverTag", body["serverTag"])
          |> maybe_put("accessSettings", body["accessSettings"])
          |> maybe_put("installedAntApps", body["installedAntApps"] || body["installedApps"])
          |> maybe_put("installedApps", body["installedAntApps"] || body["installedApps"])
          |> maybe_put("communitySettings", body["communitySettings"])
          |> maybe_put("integrations", body["integrations"])
          |> maybe_put("isPublic", body["isPublic"])
          |> maybe_put("visibility", body["visibility"])
          |> maybe_put("tier", body["tier"])
          |> maybe_put(
            "ssoEnabled",
            if(is_boolean(body["ssoEnabled"]), do: body["ssoEnabled"], else: nil)
          )
          |> maybe_put("ssoProvider", body["ssoProvider"])
          |> maybe_put("allowedEmailDomains", body["allowedEmailDomains"])
          |> maybe_put(
            "defaultChannelId",
            if(Map.has_key?(body, "defaultChannelId"), do: body["defaultChannelId"], else: nil)
          )
          |> maybe_put(
            "domainVerificationToken",
            if(Map.has_key?(body, "domainVerificationToken"),
              do: body["domainVerificationToken"],
              else: nil
            )
          )
          |> maybe_put(
            "domainVerified",
            if(is_boolean(body["domainVerified"]), do: body["domainVerified"], else: nil)
          )
          |> maybe_put(
            "ssoEnforced",
            if(is_boolean(body["ssoEnforced"]), do: body["ssoEnforced"], else: nil)
          )
          |> maybe_put("engagementSettings", ctx.effective_engagement_settings)
        else
          hub
        end
      end)
    end)
  end

  defp maybe_put(map, _key, nil), do: map
  defp maybe_put(map, key, value), do: Map.put(map, key, value)
end
