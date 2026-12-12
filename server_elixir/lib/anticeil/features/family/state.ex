defmodule AnticeilChatApi.Features.Family.State do
  alias AnticeilChatApi.Features.Family.{Links, Profile, ScreenTime, Utils}

  def format_family_state_for_user(user_id) do
    profile = Profile.ensure_family_profile(user_id)
    raw_links = Links.list_family_links_for_user(user_id)
    restrictions = ScreenTime.compute_active_restrictions_for_teen(user_id)

    partner_ids =
      raw_links
      |> Enum.map(fn link ->
        if link.guardianId == user_id, do: link.teenId, else: link.guardianId
      end)
      |> Enum.uniq()

    partner_map = Map.new(partner_ids, fn pid -> {pid, Utils.resolve_user_summary_by_id(pid)} end)

    initial = %{
      teens: [],
      guardians: [],
      pendingIncoming: [],
      pendingOutgoing: [],
      connections: []
    }

    acc =
      Enum.reduce(raw_links, initial, fn link, acc ->
        am_guardian = link.guardianId == user_id
        partner_id = if am_guardian, do: link.teenId, else: link.guardianId

        partner =
          Map.get(partner_map, partner_id, %{
            id: partner_id,
            name: partner_id,
            username: partner_id,
            avatarUrl: nil,
            email: nil
          })

        paired_date_label =
          Utils.format_date_id(link.pairedAt || link.createdAt)

        cond do
          link.status == "active" ->
            monthly_spent_idr =
              if am_guardian,
                do: ScreenTime.get_teen_monthly_spend_idr(link.teenId),
                else: restrictions.spendingCap.monthlySpentIdr

            used_minutes_today =
              if am_guardian,
                do:
                  ScreenTime.get_today_screen_time_minutes(link.teenId, link.screenTime.timezone),
                else: restrictions.usedMinutesToday

            entry = %{
              id: link.id,
              targetUserId: partner.id,
              name: partner.name,
              username: partner.username,
              avatarUrl: partner.avatarUrl,
              role: if(am_guardian, do: "teen", else: "guardian"),
              pairedAt: paired_date_label,
              pairedAtIso: link.pairedAt || link.createdAt,
              screenTime: link.screenTime,
              spendingCap: link.spendingCap,
              safeguards: link.safeguards,
              monthlySpentIdr: monthly_spent_idr,
              usedMinutesToday: used_minutes_today
            }

            acc
            |> Map.update!(:connections, &(&1 ++ [entry]))
            |> then(fn acc ->
              if am_guardian,
                do: Map.update!(acc, :teens, &(&1 ++ [entry])),
                else: Map.update!(acc, :guardians, &(&1 ++ [entry]))
            end)

          link.status == "pending" ->
            pending_entry = %{
              id: link.id,
              partnerId: partner.id,
              name: partner.name,
              username: partner.username,
              avatarUrl: partner.avatarUrl,
              requestedRole: if(am_guardian, do: "teen", else: "guardian"),
              initiatedByMe: link.initiatedBy == user_id,
              createdAt: link.createdAt
            }

            if link.initiatedBy == user_id do
              Map.update!(acc, :pendingOutgoing, &(&1 ++ [pending_entry]))
            else
              Map.update!(acc, :pendingIncoming, &(&1 ++ [pending_entry]))
            end

          true ->
            acc
        end
      end)

    %{
      myInviteCode: profile.inviteCode,
      familyTabEnabled: profile.familyTabEnabled,
      familyEmailsEnabled: profile.familyEmailsEnabled,
      lastDigestSentAt: profile.lastDigestSentAt,
      teens: acc.teens,
      guardians: acc.guardians,
      connections: acc.connections,
      pendingIncoming: acc.pendingIncoming,
      pendingOutgoing: acc.pendingOutgoing,
      activeRestrictions: restrictions
    }
  end
end
