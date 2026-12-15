defmodule Anticeil.Features.Community.Engine.HubUpdate.Sql do
  alias Anticeil.Core.Db

  def execute_hub_update_sql(hub_id, body, platform_id, ctx, normalized_vanity) do
    to_json_param = fn value ->
      cond do
        value == nil -> nil
        is_binary(value) -> value
        true -> Jason.encode!(value)
      end
    end

    Db.query(
      """
      UPDATE anticeil_community_hubs SET
          name = COALESCE($1, name),
          description = COALESCE($2, description),
          color = COALESCE($3, color),
          icon_type = COALESCE($4, icon_type),
          icon_url = COALESCE($5, icon_url),
          server_banner_url = CASE WHEN $17::boolean THEN $18::text ELSE server_banner_url END,
          banner_url = CASE WHEN $40::boolean THEN $41::text ELSE banner_url END,
          custom_invite_vanity = CASE WHEN $19::boolean THEN $20::text ELSE custom_invite_vanity END,
          invite_background_url = CASE WHEN $21::boolean THEN $22::text ELSE invite_background_url END,
          show_boost_progress_bar = COALESCE($23, show_boost_progress_bar),
          tags = CASE WHEN $6::text IS NOT NULL THEN $6 ELSE tags END,
          emojis = CASE WHEN $7::text IS NOT NULL THEN $7 ELSE emojis END,
          stickers = CASE WHEN $24::text IS NOT NULL THEN $24 ELSE stickers END,
          sounds = CASE WHEN $25::text IS NOT NULL THEN $25 ELSE sounds END,
          boosts_count = COALESCE($8, boosts_count),
          boost_tier = COALESCE($9, boost_tier),
          onboarding = CASE WHEN $10::text IS NOT NULL THEN $10 ELSE onboarding END,
          safety_settings = CASE WHEN $11::text IS NOT NULL THEN $11 ELSE safety_settings END,
          server_tag = CASE WHEN $12::text IS NOT NULL THEN $12 ELSE server_tag END,
          access_settings = CASE WHEN $13::text IS NOT NULL THEN $13 ELSE access_settings END,
          installed_ant_apps = CASE WHEN $14::text IS NOT NULL THEN $14 ELSE installed_ant_apps END,
          engagement_settings = CASE WHEN $26::text IS NOT NULL THEN $26 ELSE engagement_settings END,
          community_settings = CASE WHEN $27::text IS NOT NULL THEN $27 ELSE community_settings END,
          integrations = CASE WHEN $28::text IS NOT NULL THEN $28 ELSE integrations END,
          is_public = COALESCE($29, is_public),
          visibility = COALESCE($30, visibility),
          tier = COALESCE($31, tier),
          sso_enabled = COALESCE($32, sso_enabled),
          sso_provider = COALESCE($33, sso_provider),
          allowed_email_domains = CASE WHEN $34::text IS NOT NULL THEN $34 ELSE allowed_email_domains END,
          default_channel_id = CASE WHEN $35::boolean THEN $36::text ELSE default_channel_id END,
          domain_verification_token = COALESCE($37, domain_verification_token),
          domain_verified = COALESCE($38, domain_verified),
          sso_enforced = COALESCE($39, sso_enforced),
          updated_at = NOW()
       WHERE id = $15 AND (platform_id = $16 OR platform_id IS NULL)
      """,
      [
        body["name"],
        if(Map.has_key?(body, "description"), do: body["description"], else: nil),
        body["color"],
        body["icon"],
        body["iconUrl"],
        if(body["tags"] != nil, do: Jason.encode!(body["tags"]), else: nil),
        if(body["emojis"] != nil, do: Jason.encode!(body["emojis"]), else: nil),
        nil,
        nil,
        to_json_param.(body["onboarding"]),
        to_json_param.(body["safetySettings"]),
        to_json_param.(body["serverTag"]),
        to_json_param.(body["accessSettings"]),
        to_json_param.(body["installedAntApps"] || body["installedApps"]),
        hub_id,
        platform_id,
        ctx.has_server_banner,
        ctx.effective_server_banner || nil,
        Map.has_key?(body, "customInviteVanity"),
        normalized_vanity || nil,
        Map.has_key?(body, "inviteBackgroundUrl"),
        if(ctx.invite_background_url, do: ctx.invite_background_url, else: nil),
        if(is_boolean(body["showBoostProgressBar"]), do: body["showBoostProgressBar"], else: nil),
        to_json_param.(body["stickers"]),
        to_json_param.(body["sounds"]),
        to_json_param.(ctx.effective_engagement_settings),
        to_json_param.(body["communitySettings"]),
        to_json_param.(body["integrations"]),
        ctx.derived_is_public,
        ctx.derived_visibility,
        body["tier"],
        if(is_boolean(body["ssoEnabled"]), do: body["ssoEnabled"], else: nil),
        body["ssoProvider"],
        to_json_param.(body["allowedEmailDomains"]),
        Map.has_key?(body, "defaultChannelId"),
        body["defaultChannelId"] || nil,
        body["domainVerificationToken"] || nil,
        if(is_boolean(body["domainVerified"]), do: body["domainVerified"], else: nil),
        if(is_boolean(body["ssoEnforced"]), do: body["ssoEnforced"], else: nil),
        ctx.has_profile_banner,
        ctx.effective_profile_banner || nil
      ]
    )
  rescue
    _ -> :ok
  end
end
