defmodule AnticeilChatApi.Features.Family.Safeguards do
  alias AnticeilChatApi.Core.{Db, Kv}
  alias AnticeilChatApi.Features.Family.{Links, Profile, ScreenTime, Utils}

  def clamp_user_settings_with_family_safeguards(user_id, settings) do
    if user_id in [nil, "", "default-user", "me"] do
      settings
    else
      restrictions = ScreenTime.compute_active_restrictions_for_teen(user_id)

      if not restrictions.isSupervised do
        settings
      else
        sg = restrictions.enforcedSafeguards
        out0 = if is_map(settings), do: stringify_keys(settings), else: %{}
        perms0 = out0["permissions"] |> as_map() |> stringify_keys()
        filters0 = perms0["contentFilterSettings"] |> as_map() |> stringify_keys()

        filters =
          filters0
          |> clamp_filter(:mature, sg.lockSensitiveFilters, sg.blockMatureMedia)
          |> clamp_filter(:graphic, sg.lockSensitiveFilters, sg.blockGraphicMedia)

        {out, perms} = restrict_dms(out0, perms0, sg)
        {out, perms} = restrict_friend_requests(out, perms, sg)

        perms =
          if sg.blockAgeRestrictedCommands do
            perms
            |> Map.put("allowAgeRestrictedCommands", false)
            |> Map.put("allowAgeRestrictedIos", false)
          else
            perms
          end

        Map.put(out, "permissions", Map.put(perms, "contentFilterSettings", filters))
      end
    end
  end

  defp clamp_filter(filters, key, lock, block) do
    key_string = to_string(key)

    if lock or block do
      target = if block, do: "block", else: "blur"
      cur = filters[key_string] |> as_map() |> stringify_keys()

      Map.put(filters, key_string, %{
        "friends" =>
          if(cur["friends"] == "show" or block, do: target, else: cur["friends"] || target),
        "others" =>
          if(cur["others"] == "show" or block, do: target, else: cur["others"] || target),
        "server" =>
          if(cur["server"] == "show" or block, do: target, else: cur["server"] || target)
      })
    else
      filters
    end
  end

  defp restrict_dms(out, perms, sg) do
    if sg.restrictDmsToFriendsOnly do
      perms =
        perms
        |> Map.put("allowDmsFromServerMembers", false)
        |> Map.put("spamFilterOption", "non-friends")

      perms =
        if is_map(perms["colonyDmOverrides"]) do
          clamped = Map.new(perms["colonyDmOverrides"], fn {key, _value} -> {key, false} end)
          Map.put(perms, "colonyDmOverrides", clamped)
        else
          perms
        end

      out =
        if is_map(out["privacy"]) do
          Map.put(
            out,
            "privacy",
            Map.put(stringify_keys(out["privacy"]), "allowDmsFromServerMembers", false)
          )
        else
          out
        end

      {out, perms}
    else
      {out, perms}
    end
  end

  defp restrict_friend_requests(out, perms, sg) do
    if sg.restrictFriendRequests do
      perms = Map.put(perms, "allowFriendRequestsFrom", %{"everyone" => false})

      out =
        if is_map(out["privacy"]) do
          privacy = stringify_keys(out["privacy"])

          privacy_fr =
            privacy["allowFriendRequestsFrom"]
            |> as_map()
            |> stringify_keys()
            |> Map.put("everyone", false)

          Map.put(out, "privacy", Map.put(privacy, "allowFriendRequestsFrom", privacy_fr))
        else
          out
        end

      {out, perms}
    else
      {out, perms}
    end
  end

  def sync_guardian_safeguards_to_teen_settings(teen_id) do
    restrictions = ScreenTime.compute_active_restrictions_for_teen(teen_id)

    if restrictions.isSupervised do
      db_ready = Profile.ensure_family_tables()

      db_result =
        if db_ready do
          existing =
            case Db.query(
                   "SELECT settings FROM anticeil_user_settings WHERE user_id = $1 LIMIT 1",
                   [teen_id]
                 ) do
              {:ok, [row | _]} ->
                case row["settings"] do
                  value when is_binary(value) ->
                    case Jason.decode(value) do
                      {:ok, decoded} -> decoded
                      _ -> %{}
                    end

                  value when is_map(value) ->
                    value

                  _ ->
                    %{}
                end

              _ ->
                %{}
            end

          next = clamp_user_settings_with_family_safeguards(teen_id, existing)

          Db.query(
            """
            INSERT INTO anticeil_user_settings (user_id, settings, updated_at)
            VALUES ($1, $2::jsonb, NOW())
            ON CONFLICT (user_id) DO UPDATE SET settings = $2::jsonb, updated_at = NOW()
            """,
            [teen_id, Jason.encode!(next)]
          )
        end

      case db_result do
        {:ok, _} ->
          :ok

        _ ->
          kv_existing = Kv.get("user_settings_kv_#{teen_id}", %{})
          next_kv = clamp_user_settings_with_family_safeguards(teen_id, kv_existing)
          Kv.set("user_settings_kv_#{teen_id}", next_kv)
      end
    end
  end

  def check_family_spending_cap(user_id, amount_idr, options \\ []) do
    if user_id in [nil, "", "default-user"] or Keyword.get(options, :is_subscription, false) do
      %{allowed: true}
    else
      restrictions = ScreenTime.compute_active_restrictions_for_teen(user_id)
      cap = restrictions.spendingCap

      if not cap.enabled or cap.monthlyCapIdr == nil do
        %{allowed: true}
      else
        next_total = cap.monthlySpentIdr + max(0, round(amount_idr || 0))

        if next_total > cap.monthlyCapIdr do
          remaining = max(0, cap.monthlyCapIdr - cap.monthlySpentIdr)

          %{
            allowed: false,
            capIdr: cap.monthlyCapIdr,
            spentIdr: cap.monthlySpentIdr,
            remainingIdr: remaining,
            message:
              "Pembelian melebihi Batas Pengeluaran Bulanan Family Center (Rp #{Utils.format_number_id(cap.monthlyCapIdr)}). Sisa kuota bulan ini: Rp #{Utils.format_number_id(remaining)}."
          }
        else
          %{
            allowed: true,
            capIdr: cap.monthlyCapIdr,
            spentIdr: cap.monthlySpentIdr,
            remainingIdr: cap.remainingCapIdr
          }
        end
      end
    end
  end

  def notify_guardians_of_teen_purchase(teen_id, item_name, amount_label) do
    if teen_id not in [nil, "", "default-user"] do
      links =
        Links.list_family_links_for_user(teen_id)
        |> Enum.filter(
          &(&1.status == "active" and &1.teenId == teen_id and
              &1.spendingCap.alertGuardianOnPurchase)
        )

      if links != [] do
        teen_profile = Utils.resolve_user_summary_by_id(teen_id)

        Enum.each(links, fn link ->
          Profile.push_family_notification(%{
            userId: link.guardianId,
            actorId: teen_id,
            actorName: teen_profile.name,
            actorAvatar: teen_profile.avatarUrl,
            type: "family_purchase_alert",
            title: "Notifikasi Pembelian Remaja",
            summary:
              "#{teen_profile.name} melakukan pembelian \"#{item_name}\" (#{amount_label})."
          })
        end)
      end
    end

    :ok
  end

  defp as_map(value) when is_map(value) and not is_struct(value), do: value
  defp as_map(_), do: %{}

  defp stringify_keys(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end

  defp stringify_keys(_), do: %{}
end
