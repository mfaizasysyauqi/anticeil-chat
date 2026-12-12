defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.CoreB do
  alias Anticeil.Features.Community.Engine, as: E

  def handlers do
    %{
      create_application: fn ctx ->
        E.HubAccess.create_application(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      approve_application: fn ctx ->
        E.HubAccess.approve_application(ctx.user_id, ctx.params["hubId"], ctx.params["appId"])
      end,
      reject_application: fn ctx ->
        E.HubAccess.reject_application(ctx.user_id, ctx.params["hubId"], ctx.params["appId"])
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
      get_colony_apps: fn ctx -> E.ColonyApps.get_apps(ctx.params["hubId"]) end,
      install_colony_app: fn ctx ->
        E.ColonyApps.install_app(ctx.user_id, ctx.params["hubId"], ctx.params["appId"], ctx.body)
      end,
      uninstall_colony_app: fn ctx ->
        E.ColonyApps.uninstall_app(ctx.user_id, ctx.params["hubId"], ctx.params["appId"])
      end,
      update_colony_app_permissions: fn ctx ->
        E.ColonyApps.update_app_permissions(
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
      end
    }
  end
end
