defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.CoreA do
  alias Anticeil.Features.Community.Engine, as: E
  alias Anticeil.Features.Community.Moderation.Permissions

  def handlers do
    %{
      youtube_search: fn ctx ->
        Anticeil.Features.Community.YouTubeSearch.search(
          ctx.query["q"],
          ctx.query["category"],
          ctx.query["page"]
        )
      end,
      get_channels: fn ctx ->
        E.Channels.get_channels(ctx.query["hubId"] || ctx.query["colonyId"])
      end,
      create_channel: fn ctx -> E.Channels.create_channel(ctx.user_id, ctx.body) end,
      update_channel: fn ctx ->
        E.Channels.update_channel(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_channel: fn ctx -> E.Channels.delete_channel(ctx.user_id, ctx.params["id"]) end,
      get_channel_permissions: fn ctx ->
        E.Channels.get_channel_permissions(ctx.user_id, ctx.params["channelId"])
      end,
      update_channel_permission: fn ctx ->
        E.Channels.update_channel_permission(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.params["targetId"],
          ctx.body
        )
      end,
      delete_channel_permission: fn ctx ->
        E.Channels.delete_channel_permission(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.params["targetId"]
        )
      end,
      get_threads: fn ctx ->
        E.Threads.get_threads(ctx.user_id, ctx.params["channelId"], ctx.query["search"])
      end,
      create_thread: fn ctx ->
        E.Threads.create_thread(ctx.user_id, ctx.params["channelId"], ctx.body)
      end,
      get_thread_messages: fn ctx ->
        E.Threads.get_thread_messages(ctx.user_id, ctx.params["threadId"])
      end,
      send_thread_message: fn ctx ->
        E.Threads.send_thread_message(ctx.user_id, ctx.params["threadId"], ctx.body)
      end,
      get_messages: fn ctx ->
        E.Messages.get_messages(ctx.user_id, ctx.params["channelId"], ctx.headers, ctx.query)
      end,
      create_message: fn ctx ->
        E.MessageCreate.create_message(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.body,
          ctx.principal
        )
      end,
      clear_dm_history: fn ctx ->
        E.MessageDelete.clear_dm_history(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.query["peerId"],
          ctx.query["scope"]
        )
      end,
      mark_channel_read: fn ctx ->
        E.ChannelReads.mark_channel_read(ctx.user_id, ctx.params["channelId"])
      end,
      get_unread_counts: fn ctx -> E.Unread.get_unread_counts(ctx.user_id) end,
      delete_message: fn ctx ->
        E.MessageDelete.delete_message(
          ctx.user_id,
          ctx.params["id"],
          ctx.query["scope"] || ctx.body["scope"] || "everyone"
        )
      end,
      toggle_reaction: fn ctx ->
        E.ReactionsPins.toggle_reaction(
          ctx.user_id,
          ctx.params["id"],
          ctx.body["emoji"],
          ctx.body["isSuper"] == true
        )
      end,
      get_channel_notifications: fn ctx ->
        Anticeil.Features.Community.Notifications.Preferences.get_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"]
        )
      end,
      update_channel_notifications: fn ctx ->
        Anticeil.Features.Community.Notifications.Preferences.set_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.body
        )
      end,
      get_colony_notifications: fn ctx ->
        Anticeil.Features.Community.Notifications.Preferences.get_colony_notification_pref(
          ctx.user_id,
          ctx.params["hubId"]
        )
      end,
      update_colony_notifications: fn ctx ->
        Anticeil.Features.Community.Notifications.Preferences.set_colony_notification_pref(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.body
        )
      end,
      get_pins: fn ctx -> E.ReactionsPins.get_pins(ctx.user_id, ctx.params["channelId"]) end,
      toggle_pin: fn ctx ->
        target = ctx.params["messageId"] || ctx.params["id"] || ctx.body["messageId"]
        channel = ctx.body["channelId"] || ctx.params["channelId"]
        E.ReactionsPins.toggle_pin(ctx.user_id, target, channel, ctx.body["userName"])
      end,
      claim_gift: fn ctx ->
        E.GiftClaim.claim_gift(ctx.user_id, ctx.params["id"])
      end,
      get_members: fn ctx -> E.Members.get_members(nil, ctx.query["projectId"]) end,
      search_users: fn ctx -> E.Social.search_users(ctx.query["q"] || ctx.query["query"]) end,
      get_hub_stickers: fn ctx -> E.EmojisStickers.get_hub_stickers(ctx.params["hubId"]) end,
      create_hub_sticker: fn ctx ->
        E.EmojisStickers.create_hub_sticker(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_sticker: fn ctx ->
        E.EmojisStickers.update_hub_sticker(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["stickerId"],
          ctx.body
        )
      end,
      delete_hub_sticker: fn ctx ->
        E.EmojisStickers.delete_hub_sticker(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["stickerId"]
        )
      end,
      get_usable_emojis: fn ctx -> E.EmojisStickers.get_usable_emojis(ctx.user_id) end,
      get_hub_emojis: fn ctx -> E.EmojisStickers.get_hub_emojis(ctx.params["hubId"]) end,
      create_hub_emoji: fn ctx ->
        E.EmojisStickers.create_hub_emoji(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_emoji: fn ctx ->
        E.EmojisStickers.update_hub_emoji(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["emojiId"],
          ctx.body
        )
      end,
      delete_hub_emoji: fn ctx ->
        E.EmojisStickers.delete_hub_emoji(ctx.user_id, ctx.params["hubId"], ctx.params["emojiId"])
      end,
      get_hub_sounds: fn ctx -> E.EmojisStickers.get_hub_sounds(ctx.params["hubId"]) end,
      create_hub_sound: fn ctx ->
        E.EmojisStickers.create_hub_sound(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      update_hub_sound: fn ctx ->
        E.EmojisStickers.update_hub_sound(
          ctx.user_id,
          ctx.params["hubId"],
          ctx.params["soundId"],
          ctx.body
        )
      end,
      delete_hub_sound: fn ctx ->
        E.EmojisStickers.delete_hub_sound(ctx.user_id, ctx.params["hubId"], ctx.params["soundId"])
      end,
      play_hub_sound: fn ctx ->
        E.EmojisStickers.play_hub_sound(
          ctx.user_id,
          ctx.params["soundId"],
          ctx.body,
          ctx.params["hubId"]
        )
      end,
      search_gifs: fn ctx ->
        Anticeil.Features.Community.Gifs.search_gifs(ctx.query["q"], ctx.query["limit"])
      end,
      discover_colonies: fn ctx ->
        E.DiscoverTemplates.get_discover_colonies(ctx.query, ctx.user_id)
      end,
      get_colony_webhooks: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          Anticeil.Features.Community.Webhooks.list_colony_webhooks(ctx.params["hubId"])
        end
      end,
      create_colony_webhook: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          Anticeil.Features.Community.Webhooks.create_colony_webhook(%{
            colonyId: ctx.params["hubId"],
            channelId: ctx.body["channelId"],
            name: ctx.body["name"],
            avatarUrl: ctx.body["avatarUrl"],
            userId: ctx.user_id
          })
        end
      end,
      update_colony_webhook: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          Anticeil.Features.Community.Webhooks.update_colony_webhook(%{
            colonyId: ctx.params["hubId"],
            webhookId: ctx.params["webhookId"],
            updates: %{
              name: ctx.body["name"],
              channelId: ctx.body["channelId"],
              avatarUrl: ctx.body["avatarUrl"],
              enabled: ctx.body["enabled"]
            }
          })
        end
      end,
      regenerate_webhook_token: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          Anticeil.Features.Community.Webhooks.regenerate_webhook_token(%{
            colonyId: ctx.params["hubId"],
            webhookId: ctx.params["webhookId"]
          })
        end
      end,
      delete_colony_webhook: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          Anticeil.Features.Community.Webhooks.delete_colony_webhook(%{
            colonyId: ctx.params["hubId"],
            webhookId: ctx.params["webhookId"]
          })
        end
      end,
      get_onboarding: fn ctx -> E.HubSettings.get_onboarding(ctx.params["hubId"]) end,
      update_onboarding: fn ctx ->
        E.HubSettings.update_onboarding(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      complete_onboarding: fn ctx ->
        E.HubSettings.complete_onboarding(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      get_template: fn ctx -> E.DiscoverTemplates.get_template(ctx.params["code"]) end,
      use_template: fn ctx ->
        E.HubCreate.use_template(ctx.user_id, ctx.params["code"], ctx.body)
      end,
      sync_template: fn ctx ->
        E.DiscoverTemplates.create_or_sync_template(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      delete_template: fn ctx ->
        E.DiscoverTemplates.delete_template(ctx.user_id, ctx.params["hubId"])
      end,
      get_safety: fn ctx -> E.HubSettings.get_safety(ctx.params["hubId"]) end,
      update_safety: fn ctx ->
        E.HubSettings.update_safety(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      test_automod: fn ctx ->
        E.HubSettings.test_automod(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      safety_incidents: fn ctx -> E.HubSettings.get_safety_incidents(ctx.params["hubId"]) end,
      get_tag: fn ctx -> E.HubSettings.get_tag(ctx.params["hubId"]) end,
      update_tag: fn ctx ->
        E.HubSettings.update_tag(ctx.user_id, ctx.params["hubId"], ctx.body)
      end,
      get_access: fn ctx -> E.HubAccess.get_access(ctx.params["hubId"]) end,
      update_access: fn ctx ->
        with :ok <- Permissions.assert_colony_manager(ctx.params["hubId"], ctx.user_id) do
          E.HubAccess.update_access(ctx.params["hubId"], ctx.body)
        end
      end,
      get_join_requests: fn ctx ->
        E.HubAccess.get_join_requests(ctx.user_id, ctx.params["hubId"])
      end
    }
  end
end
