defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.CoreB do
  alias Anticeil.Features.Community.Engine, as: E
  alias Anticeil.Features.AntApps.Data.Engine.AntApps

  def handlers do
    %{
      create_join_request: fn ctx ->
        E.HubAccess.create_join_request(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      approve_join_request: fn ctx ->
        E.HubAccess.approve_join_request(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["requestId"]
        )
      end,
      reject_join_request: fn ctx ->
        E.HubAccess.reject_join_request(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["requestId"]
        )
      end,
      get_server_invitations: fn ctx -> E.BlocksInvites.get_server_invitations(ctx.user_id) end,
      invite_user_to_hub: fn ctx ->
        E.BlocksInvites.invite_user_to_hub(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      accept_server_invitation: fn ctx ->
        E.BlocksInvites.accept_server_invitation(ctx.user_id, ctx.params["id"])
      end,
      reject_server_invitation: fn ctx ->
        E.BlocksInvites.reject_server_invitation(ctx.user_id, ctx.params["id"])
      end,
      get_colony_apps: fn ctx -> AntApps.get_apps(ctx.params["hubId"]) end,
      install_colony_app: fn ctx ->
        AntApps.install_app(ctx.user_id, ctx.params["hubId"], ctx.params["appId"], ctx.body)
      end,
      uninstall_colony_app: fn ctx ->
        AntApps.uninstall_app(ctx.user_id, ctx.params["hubId"], ctx.params["appId"])
      end,
      update_colony_app_permissions: fn ctx ->
        AntApps.update_app_permissions(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["appId"],
          ctx.body
        )
      end,
      get_notifications: fn ctx -> E.Notifications.list_user_notifications(ctx.user_id) end,
      mark_notification_read: fn ctx ->
        E.Notifications.mark_notification_read(ctx.user_id, ctx.params["id"])
      end,
      mark_all_notifications_read: fn ctx ->
        E.Notifications.mark_all_notifications_read(ctx.user_id)
      end,
      create_notification_route: fn ctx ->
        E.Notifications.create_notification(ctx.user_id, ctx.body)
      end,
      notification_activity: fn ctx ->
        E.Notifications.emit_notification_activity(ctx.user_id, ctx.body)
      end,
      get_calendar_events: fn ctx -> E.Calendar.get_events(ctx.user_id) end,
      create_calendar_event: fn ctx -> E.Calendar.create_event(ctx.user_id, ctx.body) end,
      update_calendar_event: fn ctx ->
        E.Calendar.update_event(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_calendar_event: fn ctx -> E.Calendar.delete_event(ctx.user_id, ctx.params["id"]) end,
      get_assignments: fn ctx -> E.Assignments.get_assignments(ctx.user_id, ctx.query) end,
      create_assignment: fn ctx -> E.Assignments.create_assignment(ctx.user_id, ctx.body) end,
      update_assignment: fn ctx ->
        E.Assignments.update_assignment(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_assignment: fn ctx ->
        E.Assignments.delete_assignment(ctx.user_id, ctx.params["id"])
      end,
      get_call_logs: fn ctx -> E.CallLogs.get_call_logs(ctx.user_id) end,
      create_call_log: fn ctx -> E.CallLogs.create_call_log(ctx.user_id, ctx.body) end,
      delete_call_log: fn ctx -> E.CallLogs.delete_call_log(ctx.user_id, ctx.params["id"]) end,
      get_call_room: fn ctx ->
        channel_id = ctx.params["channelId"]
        room = Anticeil.Features.Community.Runtime.CallRooms.get_room(channel_id)

        room_maps =
          Enum.map(room, fn participant ->
            %{
              "userId" => participant["userId"],
              "userName" => participant["userName"],
              "userAvatar" => participant["userAvatar"],
              "hasVideo" => participant["hasVideo"],
              "hasAudio" => participant["hasAudio"],
              "isScreenSharing" => participant["isScreenSharing"]
            }
          end)

        %{
          "channelId" => channel_id,
          "active" => room != [],
          "participantCount" => length(room),
          "participants" => room_maps
        }
      end,
      webhook_doc: fn _ctx -> E.WebhookDoc.document() end,
      bot_webhook: fn ctx ->
        E.BotWebhook.ingest(ctx.user_id, ctx.query, ctx.body, ctx.headers)
      end,
      shop_items: fn ctx -> Anticeil.Features.Community.Shop.get_shop_items(ctx.query) end,
      create_shop_item: fn ctx ->
        Anticeil.Features.Community.Shop.create_shop_item(ctx.user_id, ctx.body)
      end,
      delete_shop_item: fn ctx ->
        Anticeil.Features.Community.Shop.delete_shop_item(
          ctx.user_id,
          ctx.params["itemId"]
        )
      end,
      shop_featured: fn _ctx -> Anticeil.Features.Community.Shop.get_shop_featured() end,
      update_shop_featured: fn ctx ->
        Anticeil.Features.Community.Shop.update_shop_featured(ctx.user_id, ctx.body)
      end,
      shop_balance: fn ctx ->
        Anticeil.Features.Community.Shop.get_shop_balance(ctx.user_id)
      end,
      shop_topup: fn ctx ->
        Anticeil.Features.Community.Shop.topup_shop_balance(ctx.user_id, ctx.body)
      end,
      shop_purchase: fn ctx ->
        Anticeil.Features.Community.Shop.purchase_shop_item(ctx.user_id, ctx.body)
      end,
      shop_inventory: fn ctx ->
        Anticeil.Features.Community.Shop.get_shop_inventory(ctx.user_id)
      end,
      shop_wishlist: fn ctx ->
        Anticeil.Features.Community.Shop.get_shop_wishlist(ctx.user_id)
      end,
      toggle_shop_wishlist: fn ctx ->
        Anticeil.Features.Community.Shop.toggle_shop_wishlist(
          ctx.user_id,
          ctx.params["itemId"],
          ctx.body
        )
      end,
      equip_shop_item: fn ctx ->
        Anticeil.Features.Community.Shop.equip_item(ctx.user_id, ctx.body)
      end,
      get_categories: fn ctx -> E.ShopAdmin.get_categories(ctx.query["colonyId"] || "global") end,
      create_category: fn ctx -> E.ShopAdmin.create_category(ctx.user_id, ctx.body) end,
      update_category: fn ctx ->
        E.ShopAdmin.update_category(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_category: fn ctx ->
        E.ShopAdmin.delete_category(
          ctx.user_id,
          ctx.params["id"],
          ctx.query["colonyId"] || "global"
        )
      end,
      get_community_apps: fn _ctx -> E.ShopAdmin.get_community_apps() end,
      create_community_app: fn ctx -> E.ShopAdmin.create_community_app(ctx.user_id, ctx.body) end,
      update_community_app: fn ctx ->
        E.ShopAdmin.update_community_app(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_community_app: fn ctx ->
        E.ShopAdmin.delete_community_app(ctx.user_id, ctx.params["id"])
      end,
      get_quests: fn ctx -> E.Quests.get_quests(ctx.user_id) end,
      create_quest: fn ctx -> E.Quests.create_quest(ctx.user_id, ctx.body) end,
      update_quest: fn ctx -> E.Quests.update_quest(ctx.user_id, ctx.params["id"], ctx.body) end,
      delete_quest: fn ctx -> E.Quests.delete_quest(ctx.user_id, ctx.params["id"]) end,
      accept_quest: fn ctx -> E.Quests.accept_quest(ctx.user_id, ctx.body["questId"]) end,
      progress_quest: fn ctx ->
        E.Quests.progress_quest(ctx.user_id, ctx.body["questId"], ctx.body["amount"] || 1)
      end,
      claim_quest: fn ctx -> E.Quests.claim_quest(ctx.user_id, ctx.body["questId"]) end,
      get_claimed_quests: fn ctx -> E.Quests.get_claimed_quests(ctx.user_id) end,
      get_user_profile: fn ctx ->
        Anticeil.Features.Users.ProfilePayload.get_user_profile(
          ctx.user_id,
          ctx.params["userId"]
        )
      end,
      update_user_profile: fn ctx ->
        Anticeil.Features.Users.ProfilePayload.update_user_profile(
          ctx.user_id,
          ctx.params["userId"],
          ctx.body
        )
      end,
      display_name_styles: fn _ctx -> E.DisplayStyles.get_display_name_styles() end,
      get_user_settings: fn ctx ->
        Anticeil.Features.Users.SettingsPayload.get_user_settings(
          ctx.user_id,
          ctx.params["userId"]
        )
      end,
      update_user_settings: fn ctx ->
        Anticeil.Features.Users.SettingsPayload.update_user_settings(
          ctx.user_id,
          ctx.params["userId"] || "me",
          ctx.body
        )
      end,
      user_data_export: fn ctx ->
        case Anticeil.Features.Users.DataExport.export_user_data(ctx.user_id) do
          {:ok, package, _filename} -> package
          other -> other
        end
      end,
      get_presence: fn ctx ->
        target =
          if ctx.params["userId"] in [nil, "", "me", "@me"],
            do: ctx.user_id,
            else: ctx.params["userId"]

        Anticeil.Features.Community.Runtime.State.get_user_presence(target, ctx.user_id)
      end,
      update_presence: fn ctx ->
        result =
          Anticeil.Features.Community.Runtime.State.set_user_presence_status(
            ctx.user_id,
            ctx.body["status"] || ctx.body["presence"] || "online",
            ctx.body["customText"]
          )

        %{success: true, result: result}
      end,
      get_friends: fn ctx -> E.Social.get_friends(ctx.user_id) end,
      get_friend_requests: fn ctx -> E.Social.get_friend_requests(ctx.user_id) end,
      send_friend_request: fn ctx ->
        E.FriendRequests.send_friend_request(ctx.user_id, ctx.body)
      end,
      accept_friend_request: fn ctx ->
        E.FriendRequests.accept_friend_request(ctx.user_id, ctx.params["id"])
      end,
      ignore_friend_request: fn ctx ->
        E.SocialPrefs.ignore_friend_request(ctx.user_id, ctx.params["id"])
      end,
      delete_friend: fn ctx ->
        E.SocialPrefs.delete_friend(ctx.user_id, ctx.params["friendId"])
      end,
      get_blocked_users: fn ctx -> E.BlocksInvites.get_blocked_users(ctx.user_id) end,
      block_user: fn ctx -> E.BlocksInvites.block_user(ctx.user_id, ctx.body["targetUserId"]) end,
      unblock_user: fn ctx ->
        E.BlocksInvites.unblock_user(ctx.user_id, ctx.params["targetUserId"])
      end,
      get_message_requests: fn ctx -> E.MessageRequests.get_message_requests(ctx.user_id) end,
      create_message_request: fn ctx ->
        E.MessageRequests.create_message_request(ctx.user_id, ctx.body)
      end,
      accept_message_request: fn ctx ->
        E.MessageRequests.accept_message_request(ctx.user_id, ctx.params["id"])
      end,
      ignore_message_request: fn ctx ->
        E.MessageRequests.ignore_message_request(ctx.user_id, ctx.params["id"])
      end,
      spam_message_request: fn ctx ->
        E.MessageRequests.spam_message_request(ctx.user_id, ctx.params["id"])
      end,
      get_hubs: fn ctx -> E.Hubs.get_hubs(ctx.user_id, nil) end,
      create_hub: fn ctx -> E.HubCreate.create_hub(ctx.user_id, ctx.body) end,
      update_hub: fn ctx -> E.HubUpdate.update_hub(ctx.user_id, ctx.params["id"], ctx.body) end,
      delete_hub: fn ctx -> E.HubDelete.delete_hub(ctx.user_id, ctx.params["id"]) end,
      leave_hub: fn ctx -> E.HubLifecycle.leave_hub(ctx.user_id, ctx.params["id"]) end,
      boost_hub: fn ctx -> E.HubLifecycle.boost_hub(ctx.user_id, ctx.params["id"]) end,
      get_hub_boost_status: fn ctx -> E.HubLifecycle.get_hub_boost_status(ctx.params["id"]) end,
      join_colony: fn ctx -> E.ColonyJoin.join_colony(ctx.user_id, ctx.body) end,
      reset_all_colonies: fn ctx -> E.HubLifecycle.reset_all_colonies(ctx.user_id) end,
      get_colony_members: fn ctx ->
        E.ColonyMembers.get_members(ctx.params["hubId"], ctx.user_id)
      end,
      get_stats: fn ctx -> E.ModerationActions.get_stats(ctx.user_id, ctx.params["hubId"]) end,
      get_insights: fn ctx ->
        E.Insights.get_insights(ctx.user_id, ctx.params["hubId"], ctx.query["days"])
      end,
      get_audit_log: fn ctx ->
        E.ModerationActions.get_audit_log(ctx.user_id, ctx.params["hubId"], ctx.query)
      end,
      get_bans: fn ctx -> E.ModerationActions.get_bans(ctx.user_id, ctx.params["hubId"]) end,
      create_ban: fn ctx ->
        E.ModerationActions.create_ban(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      delete_ban: fn ctx ->
        E.ModerationActions.delete_ban(ctx.user_id, ctx.params["hubId"], ctx.params["userId"])
      end,
      get_timeouts: fn ctx ->
        E.ModerationActions.get_timeouts(ctx.user_id, ctx.params["hubId"])
      end,
      timeout_member: fn ctx ->
        E.ModerationActions.timeout_member(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["userId"],
          ctx.body
        )
      end,
      remove_timeout: fn ctx ->
        E.ModerationActions.remove_timeout(ctx.user_id, ctx.params["hubId"], ctx.params["userId"])
      end,
      update_member_role: fn ctx ->
        E.HubLifecycle.update_member_role(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["userId"],
          ctx.body["role"]
        )
      end,
      kick_member: fn ctx ->
        E.HubLifecycle.kick_member(ctx.user_id, ctx.params["hubId"], ctx.params["userId"])
      end,
      get_roles: fn ctx -> E.Roles.get_roles(ctx.params["hubId"]) end,
      create_role: fn ctx -> E.Roles.create_role(ctx.user_id, ctx.params["hubId"], ctx.body) end,
      update_role: fn ctx ->
        E.Roles.update_role(ctx.user_id, ctx.params["hubId"], ctx.params["roleId"], ctx.body)
      end,
      delete_role: fn ctx ->
        E.Roles.delete_role(ctx.user_id, ctx.params["hubId"], ctx.params["roleId"])
      end,
      get_invites: fn ctx -> E.InviteManagement.get_invites(ctx.user_id, ctx.params["hubId"]) end,
      create_invite: fn ctx ->
        E.InviteManagement.create_invite(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      delete_invite: fn ctx ->
        E.InviteManagement.delete_invite(ctx.user_id, ctx.params["hubId"], ctx.params["inviteId"])
      end,
      regenerate_primary_invite: fn ctx ->
        E.InviteManagement.regenerate_primary_invite(ctx.user_id, ctx.params["hubId"])
      end,
      resolve_invite: fn ctx ->
        E.InviteManagement.resolve_invite(ctx.params["code"], ctx.user_id)
      end
    }
  end
end
