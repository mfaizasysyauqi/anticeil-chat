defmodule AnticeilChatApi.Features.Family.Reports.Activity do
  alias AnticeilChatApi.Core.Time
  alias AnticeilChatApi.Features.Family.{Links, Profile, ScreenTime, Utils}
  alias AnticeilChatApi.Features.Family.Reports.{Records, Social}

  def get_family_member_activity(opts) do
    caller_id = opts.callerId
    target_member_id = opts.targetMemberId
    days = round(min(30, max(1, to_number(opts[:days]) || 7)))

    allowed =
      if caller_id == target_member_id do
        true
      else
        Links.list_family_links_for_user(caller_id)
        |> Enum.any?(
          &(&1.status == "active" and &1.guardianId == caller_id and &1.teenId == target_member_id)
        )
      end

    if not allowed do
      %{
        ok: false,
        status: 403,
        error: "Anda tidak memiliki izin melihat ringkasan aktivitas akun ini."
      }
    else
      Profile.ensure_family_tables()
      since_iso = DateTime.utc_now() |> DateTime.add(-days * 86_400, :second) |> Time.to_js_iso()
      target_user = Utils.resolve_user_summary_by_id(target_member_id)
      target_links = Links.list_family_links_for_user(target_member_id)
      is_guardian_viewing = caller_id != target_member_id

      matched_link =
        if is_guardian_viewing do
          Enum.find(
            target_links,
            &(&1.status == "active" and &1.guardianId == caller_id and
                &1.teenId == target_member_id)
          )
        else
          Enum.find(target_links, &(&1.status == "active" and &1.teenId == target_member_id))
        end

      new_friends = Social.load_new_friends(target_member_id, since_iso)
      colonies = Social.load_colonies(target_member_id, since_iso)
      peer_map = Social.load_messaged_peers(target_member_id, since_iso)

      %{
        totalCallsCount: total_calls,
        dmVoiceMinutes: dm_minutes,
        colonyVoiceMinutes: colony_minutes,
        peerMap: peer_map
      } =
        Social.load_call_stats(target_member_id, since_iso, peer_map)

      purchases = Records.load_purchases(target_member_id, since_iso)
      gifts_received = Records.load_gifts_received(target_member_id, since_iso)
      shared_reports = Records.load_shared_reports(target_member_id, since_iso)

      messaged_or_called =
        peer_map
        |> Map.values()
        |> Enum.sort_by(& &1.lastInteractionAt, :desc)

      restrictions = ScreenTime.compute_active_restrictions_for_teen(target_member_id)

      total_spent_idr =
        purchases
        |> Enum.filter(&(&1.currency == "IDR"))
        |> Enum.reduce(0, fn p, acc -> acc + round(p.amount || 0) end)

      %{
        ok: true,
        member: target_user,
        days: days,
        sinceIso: since_iso,
        isGuardianView: is_guardian_viewing,
        transparentNotice:
          "Ringkasan aktivitas ini ditampilkan identik antara Wali dan Remaja. Isi pesan teks, rekaman suara, dan panggilan tidak pernah ditampilkan.",
        controls:
          if matched_link do
            %{
              linkId: matched_link.id,
              screenTime: matched_link.screenTime,
              spendingCap: matched_link.spendingCap,
              safeguards: matched_link.safeguards
            }
          else
            nil
          end,
        activeRestrictions: restrictions,
        totals: %{
          newFriendsCount: length(new_friends),
          activeColoniesCount: length(colonies),
          messagedOrCalledCount: length(messaged_or_called),
          voiceVideoMinutes: dm_minutes + colony_minutes,
          dmVoiceMinutes: dm_minutes,
          colonyVoiceMinutes: colony_minutes,
          totalCallsCount: total_calls,
          totalPurchasesCount: length(purchases),
          totalSpentIdr: total_spent_idr,
          monthlySpentIdr: restrictions.spendingCap.monthlySpentIdr,
          giftsReceivedCount: length(gifts_received),
          sharedReportsCount: length(shared_reports)
        },
        newFriends: new_friends,
        colonies: colonies,
        messagedOrCalled: messaged_or_called,
        purchases: purchases,
        giftsReceived: gifts_received,
        sharedReports: shared_reports
      }
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> nil
    end
  end

  defp to_number(_), do: nil
end
