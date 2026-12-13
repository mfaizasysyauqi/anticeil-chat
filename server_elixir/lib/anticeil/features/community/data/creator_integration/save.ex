defmodule Anticeil.Features.Community.CreatorIntegration.Save do
  alias Anticeil.Features.Community.CreatorIntegration.Channels
  alias Anticeil.Features.Community.CreatorIntegration.Store

  def save_creator_integration(hub_id, provider, body, actor_name \\ nil, opts \\ %{}) do
    oauth = oauth_identity(provider, opts[:user_id])

    raw_input =
      if is_map(oauth) do
        oauth["profileUrl"] || oauth["accountName"] || ""
      else
        body["channelUrl"] || body["accountName"] || body["channelName"] || body["input"] || ""
      end

    case Channels.normalize_creator_channel(provider, raw_input) do
      {:error, error} ->
        {:error, 400, error}

      {:ok, normalized} ->
        all_integrations = Store.get_hub_integrations_record(hub_id)
        prev = if is_map(all_integrations[provider]), do: all_integrations[provider], else: %{}

        public_meta =
          if is_map(oauth) do
            %{
              verifiedOnline: true,
              displayTitle: oauth["displayName"] || normalized.accountName,
              avatarUrl: oauth["avatarUrl"]
            }
          else
            Channels.verify_creator_channel_public(provider, normalized, %{
              skipLookup: body["skipPublicLookup"] == true
            })
          end

        now_iso = Anticeil.Core.Time.now_iso()

        grace_period_days =
          if to_int(body["gracePeriodDays"]) in [1, 3, 7, 14, 30],
            do: to_int(body["gracePeriodDays"]),
            else: to_int(prev["gracePeriodDays"] || 7)

        entry =
          prev
          |> Map.put("connected", true)
          |> Map.put("channelUrl", normalized.channelUrl)
          |> Map.put(
            "displayTitle",
            public_meta[:displayTitle] || body["displayTitle"] || prev["displayTitle"] ||
              normalized.accountName
          )
          |> Map.put(
            "avatarUrl",
            public_meta[:avatarUrl] || body["avatarUrl"] || prev["avatarUrl"] || nil
          )
          |> Map.put("verifiedOnline", public_meta.verifiedOnline)
          |> Map.put(
            "oauthConnected",
            is_map(oauth) or
              (normalized.channelUrl == prev["channelUrl"] and prev["oauthConnected"] == true)
          )
          |> Map.put(
            "oauthUserId",
            oauth_field(oauth, opts, prev, normalized, "oauthUserId", "userId")
          )
          |> Map.put(
            "oauthAccountId",
            oauth_field(oauth, opts, prev, normalized, "oauthAccountId", "accountId")
          )
          |> Map.put(
            "roleId",
            if(Map.has_key?(body, "roleId"), do: body["roleId"] || nil, else: prev["roleId"])
          )
          |> Map.put(
            "roleName",
            if(Map.has_key?(body, "roleName"),
              do: body["roleName"] || nil,
              else: prev["roleName"]
            )
          )
          |> Map.put("gracePeriodDays", grace_period_days)
          |> Map.put(
            "autoAssignRole",
            if(Map.has_key?(body, "autoAssignRole"),
              do: body["autoAssignRole"] == true,
              else: prev["autoAssignRole"] != false
            )
          )
          |> Map.put(
            "syncEmotes",
            if(provider == "twitch",
              do:
                if(Map.has_key?(body, "syncEmotes"),
                  do: body["syncEmotes"] == true,
                  else: prev["syncEmotes"] == true
                ),
              else: nil
            )
          )
          |> Map.put(
            "notificationChannelId",
            if(Map.has_key?(body, "notificationChannelId"),
              do: body["notificationChannelId"] || nil,
              else: prev["notificationChannelId"]
            )
          )
          |> Map.put(
            "liveAnnouncementsEnabled",
            if(Map.has_key?(body, "liveAnnouncementsEnabled"),
              do: body["liveAnnouncementsEnabled"] == true,
              else: prev["liveAnnouncementsEnabled"] != false
            )
          )
          |> Map.put("connectedAt", prev["connectedAt"] || now_iso)
          |> Map.put("updatedAt", now_iso)
          |> then(fn entry ->
            if provider == "twitch",
              do: Map.put(entry, "accountName", normalized.accountName),
              else: Map.put(entry, "channelName", normalized.accountName)
          end)

        next_all = Map.put(all_integrations, provider, entry)
        Store.persist_hub_integrations_record(hub_id, next_all)

        Anticeil.Features.Community.Audit.record_colony_audit_log(%{
          hubId: hub_id,
          action: "CREATOR_INTEGRATION_CONNECTED",
          actorName: actor_name || "Admin",
          targetName: normalized.accountName,
          details: %{
            "provider" => provider,
            "channelUrl" => normalized.channelUrl,
            "verifiedOnline" => public_meta.verifiedOnline,
            "oauthConnected" => is_map(oauth)
          }
        })

        {:ok, %{provider: provider, integration: entry, integrations: next_all}}
    end
  end

  defp oauth_identity(_provider, user_id) when user_id in [nil, ""], do: nil

  defp oauth_identity(provider, user_id) do
    case Anticeil.Core.Kv.get("#{provider}_connector_#{user_id}", nil) do
      connector when is_map(connector) ->
        if connector["accessToken"] not in [nil, ""], do: connector, else: nil

      _ ->
        nil
    end
  end

  defp oauth_field(oauth, opts, prev, normalized, stored_key, oauth_key) do
    cond do
      is_map(oauth) ->
        key = if oauth_key == "userId", do: opts[:user_id], else: oauth[oauth_key]
        if key in [nil, ""], do: nil, else: to_string(key)

      normalized.channelUrl == prev["channelUrl"] ->
        prev[stored_key]

      true ->
        nil
    end
  end

  def to_int(nil), do: 0
  def to_int(value) when is_integer(value), do: value
  def to_int(value) when is_float(value), do: trunc(value)

  def to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  def to_int(_), do: 0
end
