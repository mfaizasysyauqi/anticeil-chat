defmodule AnticeilChatApi.Features.Users.Permissions.Policy.Gates do
  alias AnticeilChatApi.Features.Users.Permissions.Policy.{Content, Relationship}
  alias AnticeilChatApi.Features.Users.Permissions.Settings

  def evaluate_friend_request_permission(sender_id, receiver_id) do
    perms = Settings.load_user_full_settings(receiver_id).permissions
    rel = Relationship.evaluate_relationship(sender_id, receiver_id)
    fr = perms.allowFriendRequestsFrom

    cond do
      rel.isBlocked ->
        %{
          allowed: false,
          status: 403,
          error: "USER_BLOCKED",
          message:
            "Tidak dapat mengirim permintaan pertemanan karena salah satu pengguna memblokir.",
          perms: perms
        }

      fr.everyone ->
        %{allowed: true, perms: perms}

      fr.friendsOfFriends and rel.mutualFriendsCount > 0 ->
        %{allowed: true, perms: perms}

      fr.serverMembers and rel.sharedColonyIds != [] ->
        allows_from_shared =
          Enum.any?(rel.sharedColonyIds, fn hub_id ->
            resolve_override(perms.colonyDmOverrides, hub_id, perms.allowDmsFromServerMembers) !=
              false
          end)

        if allows_from_shared do
          %{allowed: true, perms: perms}
        else
          friend_restricted(perms)
        end

      true ->
        friend_restricted(perms)
    end
  end

  defp friend_restricted(perms) do
    %{
      allowed: false,
      status: 403,
      error: "FRIEND_REQUEST_RESTRICTED",
      message:
        "Pengguna ini membatasi siapa yang dapat mengirim permintaan pertemanan sesuai pengaturan Izin Pesan mereka.",
      perms: perms
    }
  end

  def evaluate_direct_message_policy(params) do
    sender_id = params.senderId
    peer_id = params.peerId
    channel_id = params.channelId
    content = params[:content]
    attachments = params[:attachments] || []
    is_game_invite = params[:isGameInvite] == true
    is_age_restricted = params[:isAgeRestrictedCommand] == true
    is_explicit_spam = params[:isExplicitSpam] == true

    sender_perms = Settings.load_user_full_settings(sender_id).permissions
    recipient_full = Settings.load_user_full_settings(peer_id)
    recipient_perms = recipient_full.permissions
    safe_dm = recipient_full.privacy.safeDirectMessaging || "safe"
    rel = Relationship.evaluate_relationship(sender_id, peer_id, channel_id)

    should_scan =
      cond do
        safe_dm == "safe" -> true
        safe_dm == "friends" -> not rel.areFriends
        true -> false
      end

    cond do
      rel.isBlocked ->
        %{
          action: "reject",
          status: 403,
          error: "USER_BLOCKED",
          message: "Pesan tidak dapat dikirim karena salah satu pengguna memblokir."
        }

      is_age_restricted and not sender_perms.allowAgeRestrictedCommands ->
        %{
          action: "reject",
          status: 403,
          error: "AGE_RESTRICTED_COMMAND_DISABLED",
          message:
            "Perintah aplikasi terbatas usia (18+) dinonaktifkan di pengaturan Izin Pesan Anda."
        }

      has_activity_invite?(is_game_invite, attachments) and
          not recipient_perms.allowGameDmsAndInvites ->
        %{
          action: "reject",
          status: 403,
          error: "GAME_DMS_DISABLED",
          message:
            "Penerima menonaktifkan pesan langsung dan undangan dari game/aplikasi terhubung."
        }

      true ->
        spam_detected = Content.detect_spam_message(content, attachments, is_explicit_spam)

        spam_rule_triggered =
          case recipient_perms.spamFilterOption do
            "all" -> spam_detected
            "non-friends" -> not rel.areFriends and spam_detected
            _ -> false
          end

        if rel.areFriends or rel.hasAcceptedDmConversation do
          cond do
            spam_rule_triggered and recipient_perms.enableMessageRequests ->
              %{action: "queue_request", isSpam: true, mutualServers: length(rel.sharedColonyIds)}

            spam_rule_triggered and not recipient_perms.enableMessageRequests ->
              %{
                action: "reject",
                status: 403,
                error: "MESSAGE_FILTERED_AS_SPAM",
                message: "Pesan ditolak oleh filter keamanan spam penerima."
              }

            true ->
              %{
                action: "deliver",
                shouldScanSafeDm: should_scan,
                safeDirectMessaging: safe_dm,
                isFriendSender: rel.areFriends
              }
          end
        else
          allowed_via_shared =
            Enum.any?(rel.sharedColonyIds, fn hub_id ->
              resolve_override(
                recipient_perms.colonyDmOverrides,
                hub_id,
                recipient_perms.allowDmsFromServerMembers
              ) != false
            end)

          cond do
            not allowed_via_shared and
                (rel.sharedColonyIds != [] or not recipient_perms.allowDmsFromServerMembers or
                   not recipient_perms.enableMessageRequests) ->
              %{
                action: "reject",
                status: 403,
                error: "DM_DISABLED_BY_RECIPIENT",
                message:
                  "Pengguna ini tidak menerima pesan langsung dari anggota colony atau non-teman."
              }

            spam_rule_triggered ->
              %{action: "queue_request", isSpam: true, mutualServers: length(rel.sharedColonyIds)}

            recipient_perms.enableMessageRequests or rel.sharedColonyIds == [] ->
              if not recipient_perms.enableMessageRequests do
                %{
                  action: "reject",
                  status: 403,
                  error: "DM_DISABLED_BY_RECIPIENT",
                  message: "Pengguna ini menonaktifkan penerimaan pesan dari non-teman."
                }
              else
                %{
                  action: "queue_request",
                  isSpam: false,
                  mutualServers: length(rel.sharedColonyIds)
                }
              end

            true ->
              %{
                action: "deliver",
                shouldScanSafeDm: should_scan,
                safeDirectMessaging: safe_dm,
                isFriendSender: rel.areFriends
              }
          end
        end
    end
  end

  def enforce_message_request_create_policy(params) do
    sender_id = params.senderId
    receiver_id = params.receiverId
    initial_message = params[:initialMessage]
    explicit_spam = params[:explicitSpam] == true
    mutual_servers = params[:mutualServers]

    recipient_perms = Settings.load_user_full_settings(receiver_id).permissions
    rel = Relationship.evaluate_relationship(sender_id, receiver_id)

    cond do
      rel.isBlocked ->
        %{
          allowed: false,
          status: 403,
          error: "USER_BLOCKED",
          message: "Tidak dapat mengirim permintaan pesan karena pengguna memblokir.",
          isSpam: false,
          mutualServers: 0
        }

      true ->
        allowed_via_shared =
          Enum.any?(rel.sharedColonyIds, fn hub_id ->
            resolve_override(
              recipient_perms.colonyDmOverrides,
              hub_id,
              recipient_perms.allowDmsFromServerMembers
            ) != false
          end)

        if not recipient_perms.enableMessageRequests or
             (not allowed_via_shared and
                (rel.sharedColonyIds != [] or not recipient_perms.allowDmsFromServerMembers)) do
          %{
            allowed: false,
            status: 403,
            error: "MESSAGE_REQUESTS_DISABLED",
            message: "Pengguna ini menonaktifkan penerimaan Permintaan Pesan.",
            isSpam: false,
            mutualServers: length(rel.sharedColonyIds)
          }
        else
          spam_detected =
            AnticeilChatApi.Features.Users.Permissions.Policy.Content.detect_spam_message(
              initial_message,
              nil,
              explicit_spam
            )

          is_spam =
            case recipient_perms.spamFilterOption do
              "all" -> spam_detected
              "non-friends" -> not rel.areFriends and spam_detected
              _ -> false
            end

          %{
            allowed: true,
            isSpam: is_spam,
            mutualServers:
              if(is_number(mutual_servers) and mutual_servers > 0,
                do: mutual_servers,
                else: length(rel.sharedColonyIds)
              )
          }
        end
    end
  end

  defp has_activity_invite?(is_game_invite, attachments) do
    is_game_invite or
      (is_list(attachments) and Enum.any?(attachments, &(is_map(&1) and &1["type"] == "activity")))
  end

  defp resolve_override(overrides, hub_id, fallback) do
    overrides = if is_map(overrides), do: overrides, else: %{}

    case Map.fetch(overrides, hub_id) do
      {:ok, value} -> value
      :error -> fallback
    end
  end
end
