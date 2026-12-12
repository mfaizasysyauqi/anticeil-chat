defmodule AnticeilChatApi.Features.Community.Engine.RouteRegistry do
  alias AnticeilChatApi.Features.Community.Engine, as: E

  @routes [
    {:get, ["youtube", "search"], :youtube_search},
    {:get, ["channels"], :get_channels},
    {:post, ["channels"], :create_channel},
    {:put, ["channels", ":id"], :update_channel},
    {:delete, ["channels", ":id"], :delete_channel},
    {:get, ["channels", ":channelId", "permissions"], :get_channel_permissions},
    {:put, ["channels", ":channelId", "permissions", ":targetId"], :update_channel_permission},
    {:delete, ["channels", ":channelId", "permissions", ":targetId"], :delete_channel_permission},
    {:get, ["channels", ":channelId", "threads"], :get_threads},
    {:post, ["channels", ":channelId", "threads"], :create_thread},
    {:get, ["threads", ":threadId", "messages"], :get_thread_messages},
    {:post, ["threads", ":threadId", "messages"], :send_thread_message},
    {:get, ["channels", ":channelId", "messages"], :get_messages},
    {:post, ["channels", ":channelId", "messages"], :create_message},
    {:delete, ["channels", ":channelId", "messages"], :clear_dm_history},
    {:post, ["channels", ":channelId", "read"], :mark_channel_read},
    {:get, ["unread-counts"], :get_unread_counts},
    {:delete, ["messages", ":id"], :delete_message},
    {:post, ["messages", ":id", "reactions"], :toggle_reaction},
    {:get, ["channels", ":channelId", "notifications"], :get_channel_notifications},
    {:put, ["channels", ":channelId", "notifications"], :update_channel_notifications},
    {:get, ["colonies", ":hubId", "notifications"], :get_colony_notifications},
    {:put, ["colonies", ":hubId", "notifications"], :update_colony_notifications},
    {:get, ["hubs", ":hubId", "notifications"], :get_colony_notifications},
    {:put, ["hubs", ":hubId", "notifications"], :update_colony_notifications},
    {:get, ["channels", ":channelId", "pins"], :get_pins},
    {:post, ["channels", ":channelId", "pins"], :toggle_pin},
    {:delete, ["channels", ":channelId", "pins", ":messageId"], :toggle_pin},
    {:post, ["messages", ":id", "pin"], :toggle_pin},
    {:post, ["messages", ":id", "claim-gift"], :claim_gift},
    {:get, ["members"], :get_members},
    {:get, ["users", "search"], :search_users},
    {:get, ["hubs", ":hubId", "stickers"], :get_hub_stickers},
    {:post, ["hubs", ":hubId", "stickers"], :create_hub_sticker},
    {:put, ["hubs", ":hubId", "stickers", ":stickerId"], :update_hub_sticker},
    {:delete, ["hubs", ":hubId", "stickers", ":stickerId"], :delete_hub_sticker},
    {:get, ["emojis", "usable"], :get_usable_emojis},
    {:get, ["colonies", "emojis", "usable"], :get_usable_emojis},
    {:get, ["users", "me", "emojis"], :get_usable_emojis},
    {:get, ["hubs", ":hubId", "emojis"], :get_hub_emojis},
    {:post, ["hubs", ":hubId", "emojis"], :create_hub_emoji},
    {:put, ["hubs", ":hubId", "emojis", ":emojiId"], :update_hub_emoji},
    {:delete, ["hubs", ":hubId", "emojis", ":emojiId"], :delete_hub_emoji},
    {:get, ["hubs", ":hubId", "sounds"], :get_hub_sounds},
    {:post, ["hubs", ":hubId", "sounds"], :create_hub_sound},
    {:put, ["hubs", ":hubId", "sounds", ":soundId"], :update_hub_sound},
    {:delete, ["hubs", ":hubId", "sounds", ":soundId"], :delete_hub_sound},
    {:post, ["hubs", ":hubId", "sounds", ":soundId", "play"], :play_hub_sound},
    {:post, ["hubs", ":hubId", "soundboard", "play"], :play_hub_sound},
    {:get, ["gifs", "search"], :search_gifs},
    {:get, ["gifs", "trending"], :search_gifs},
    {:get, ["colonies", "discover"], :discover_colonies},
    {:get, ["hubs", "discover"], :discover_colonies},
    {:get, ["colonies", ":hubId", "webhooks"], :get_colony_webhooks},
    {:post, ["colonies", ":hubId", "webhooks"], :create_colony_webhook},
    {:put, ["colonies", ":hubId", "webhooks", ":webhookId"], :update_colony_webhook},
    {:post, ["colonies", ":hubId", "webhooks", ":webhookId", "regenerate-token"],
     :regenerate_webhook_token},
    {:delete, ["colonies", ":hubId", "webhooks", ":webhookId"], :delete_colony_webhook},
    {:get, ["hubs", ":hubId", "webhooks"], :get_colony_webhooks},
    {:post, ["hubs", ":hubId", "webhooks"], :create_colony_webhook},
    {:put, ["hubs", ":hubId", "webhooks", ":webhookId"], :update_colony_webhook},
    {:post, ["hubs", ":hubId", "webhooks", ":webhookId", "regenerate-token"],
     :regenerate_webhook_token},
    {:delete, ["hubs", ":hubId", "webhooks", ":webhookId"], :delete_colony_webhook},
    {:get, ["colonies", ":hubId", "onboarding"], :get_onboarding},
    {:put, ["colonies", ":hubId", "onboarding"], :update_onboarding},
    {:post, ["colonies", ":hubId", "onboarding", "complete"], :complete_onboarding},
    {:get, ["hubs", ":hubId", "onboarding"], :get_onboarding},
    {:put, ["hubs", ":hubId", "onboarding"], :update_onboarding},
    {:post, ["hubs", ":hubId", "onboarding", "complete"], :complete_onboarding},
    {:get, ["templates", ":code"], :get_template},
    {:post, ["templates", ":code", "use"], :use_template},
    {:post, ["colonies", ":hubId", "template"], :sync_template},
    {:delete, ["colonies", ":hubId", "template"], :delete_template},
    {:post, ["hubs", ":hubId", "template"], :sync_template},
    {:delete, ["hubs", ":hubId", "template"], :delete_template},
    {:get, ["colonies", ":hubId", "safety"], :get_safety},
    {:put, ["colonies", ":hubId", "safety"], :update_safety},
    {:post, ["colonies", ":hubId", "safety", "test"], :test_automod},
    {:get, ["colonies", ":hubId", "safety", "incidents"], :safety_incidents},
    {:get, ["hubs", ":hubId", "safety"], :get_safety},
    {:put, ["hubs", ":hubId", "safety"], :update_safety},
    {:post, ["hubs", ":hubId", "safety", "test"], :test_automod},
    {:get, ["hubs", ":hubId", "safety", "incidents"], :safety_incidents},
    {:get, ["colonies", ":hubId", "tag"], :get_tag},
    {:put, ["colonies", ":hubId", "tag"], :update_tag},
    {:get, ["hubs", ":hubId", "tag"], :get_tag},
    {:put, ["hubs", ":hubId", "tag"], :update_tag},
    {:get, ["colonies", ":hubId", "access"], :get_access},
    {:put, ["colonies", ":hubId", "access"], :update_access},
    {:get, ["hubs", ":hubId", "access"], :get_access},
    {:put, ["hubs", ":hubId", "access"], :update_access},
    {:get, ["colonies", ":hubId", "applications"], :get_applications},
    {:post, ["colonies", ":hubId", "applications"], :create_application},
    {:post, ["colonies", ":hubId", "applications", ":appId", "approve"], :approve_application},
    {:post, ["colonies", ":hubId", "applications", ":appId", "reject"], :reject_application},
    {:get, ["hubs", ":hubId", "applications"], :get_applications},
    {:post, ["hubs", ":hubId", "applications"], :create_application},
    {:post, ["hubs", ":hubId", "applications", ":appId", "approve"], :approve_application},
    {:post, ["hubs", ":hubId", "applications", ":appId", "reject"], :reject_application},
    {:get, ["colony-invitations"], :get_server_invitations},
    {:post, ["colonies", ":hubId", "invite-user"], :invite_user_to_hub},
    {:post, ["colony-invitations", ":id", "accept"], :accept_server_invitation},
    {:post, ["colony-invitations", ":id", "reject"], :reject_server_invitation},
    {:get, ["colonies", ":hubId", "apps"], :get_colony_apps},
    {:post, ["colonies", ":hubId", "apps", ":appId", "install"], :install_colony_app},
    {:delete, ["colonies", ":hubId", "apps", ":appId"], :uninstall_colony_app},
    {:put, ["colonies", ":hubId", "apps", ":appId", "permissions"],
     :update_colony_app_permissions},
    {:get, ["hubs", ":hubId", "apps"], :get_colony_apps},
    {:post, ["hubs", ":hubId", "apps", ":appId", "install"], :install_colony_app},
    {:delete, ["hubs", ":hubId", "apps", ":appId"], :uninstall_colony_app},
    {:put, ["hubs", ":hubId", "apps", ":appId", "permissions"], :update_colony_app_permissions},
    {:get, ["notifications"], :get_notifications},
    {:put, ["notifications", ":id", "read"], :mark_notification_read},
    {:put, ["notifications", "read-all"], :mark_all_notifications_read},
    {:post, ["notifications"], :create_notification_route},
    {:post, ["notifications", "activity"], :notification_activity},
    {:get, ["calendar", "events"], :get_calendar_events},
    {:post, ["calendar", "events"], :create_calendar_event},
    {:put, ["calendar", "events", ":id"], :update_calendar_event},
    {:delete, ["calendar", "events", ":id"], :delete_calendar_event},
    {:get, ["assignments"], :get_assignments},
    {:post, ["assignments"], :create_assignment},
    {:put, ["assignments", ":id"], :update_assignment},
    {:delete, ["assignments", ":id"], :delete_assignment},
    {:get, ["calls", "logs"], :get_call_logs},
    {:post, ["calls", "logs"], :create_call_log},
    {:delete, ["calls", "logs", ":id"], :delete_call_log},
    {:get, ["channels", ":channelId", "call"], :get_call_room},
    {:get, ["webhook"], :webhook_doc},
    {:post, ["webhook"], :bot_webhook},
    {:post, ["bot", "message"], :bot_webhook},
    {:post, ["bot"], :bot_webhook},
    {:get, ["shop", "items"], :shop_items},
    {:post, ["shop", "items"], :create_shop_item},
    {:delete, ["shop", "items", ":itemId"], :delete_shop_item},
    {:get, ["shop", "featured"], :shop_featured},
    {:post, ["shop", "featured"], :update_shop_featured},
    {:get, ["shop", "balance"], :shop_balance},
    {:post, ["shop", "topup"], :shop_topup},
    {:post, ["shop", "purchase"], :shop_purchase},
    {:get, ["shop", "inventory"], :shop_inventory},
    {:get, ["shop", "wishlist"], :shop_wishlist},
    {:post, ["shop", "wishlist", ":itemId"], :toggle_shop_wishlist},
    {:post, ["shop", "equip"], :equip_shop_item},
    {:get, ["colony", "categories"], :get_categories},
    {:post, ["colony", "categories"], :create_category},
    {:put, ["colony", "categories", ":id"], :update_category},
    {:delete, ["colony", "categories", ":id"], :delete_category},
    {:get, ["categories"], :get_categories},
    {:post, ["categories"], :create_category},
    {:put, ["categories", ":id"], :update_category},
    {:delete, ["categories", ":id"], :delete_category},
    {:get, ["apps"], :get_community_apps},
    {:post, ["apps"], :create_community_app},
    {:put, ["apps", ":id"], :update_community_app},
    {:delete, ["apps", ":id"], :delete_community_app},
    {:get, ["quests"], :get_quests},
    {:post, ["quests"], :create_quest},
    {:put, ["quests", ":id"], :update_quest},
    {:delete, ["quests", ":id"], :delete_quest},
    {:post, ["quests", "accept"], :accept_quest},
    {:post, ["quests", "progress"], :progress_quest},
    {:post, ["quests", "claim"], :claim_quest},
    {:get, ["quests", "claimed"], :get_claimed_quests},
    {:get, ["users", "me", "profile"], :get_user_profile},
    {:put, ["users", "me", "profile"], :update_user_profile},
    {:get, ["users", ":userId", "profile"], :get_user_profile},
    {:put, ["users", ":userId", "profile"], :update_user_profile},
    {:get, ["users", "display-name-styles"], :display_name_styles},
    {:get, ["users", "me", "settings"], :get_user_settings},
    {:put, ["users", "me", "settings"], :update_user_settings},
    {:patch, ["users", "me", "settings"], :update_user_settings},
    {:get, ["users", "@me", "settings"], :get_user_settings},
    {:put, ["users", "@me", "settings"], :update_user_settings},
    {:patch, ["users", "@me", "settings"], :update_user_settings},
    {:get, ["users", ":userId", "settings"], :get_user_settings},
    {:get, ["users", "me", "data-export"], :user_data_export},
    {:get, ["users", "@me", "data-export"], :user_data_export},
    {:get, ["users", "me", "presence"], :get_presence},
    {:put, ["users", "me", "presence"], :update_presence},
    {:post, ["users", "me", "presence"], :update_presence},
    {:get, ["users", "@me", "presence"], :get_presence},
    {:put, ["users", "@me", "presence"], :update_presence},
    {:get, ["users", ":userId", "presence"], :get_presence},
    {:get, ["colony", "categories"], :get_categories},
    {:post, ["colony", "categories"], :create_category},
    {:put, ["colony", "categories", ":id"], :update_category},
    {:delete, ["colony", "categories", ":id"], :delete_category},
    {:get, ["community", "apps"], :get_community_apps},
    {:post, ["community", "apps"], :create_community_app},
    {:put, ["community", "apps", ":id"], :update_community_app},
    {:delete, ["community", "apps", ":id"], :delete_community_app},
    {:get, ["community", "my-webhooks"], :get_my_webhooks},
    {:get, ["webhooks", "mine"], :get_my_webhooks},
    {:get, ["community", "users", ":targetUserId", "mutual-colonies"], :mutual_colonies},
    {:get, ["community", "friends", "pinned"], :get_pinned_friends},
    {:post, ["community", "friends", ":friendId", "pin"], :toggle_pin_friend},
    {:get, ["community", "chat-prefs"], :get_chat_prefs},
    {:put, ["community", "chat-prefs", "action"], :update_chat_prefs_action},
    {:post, ["community", "chat-lists"], :create_chat_list},
    {:put, ["community", "chat-lists", ":listId"], :update_chat_list},
    {:delete, ["community", "chat-lists", ":listId"], :delete_chat_list},
    {:get, ["community", "connectors"], :get_connectors},
    {:post, ["community", "connectors"], :create_connector},
    {:put, ["community", "connectors", ":id"], :update_connector},
    {:delete, ["community", "connectors", ":id"], :delete_connector},
    {:get, ["community", "connections"], :get_connectors},
    {:post, ["community", "connections"], :create_connector},
    {:put, ["community", "connections", ":id"], :update_connector},
    {:delete, ["community", "connections", ":id"], :delete_connector},
    {:get, ["ai-command-center", "sessions"], :ai_sessions_list},
    {:post, ["ai-command-center", "sessions"], :ai_sessions_create},
    {:patch, ["ai-command-center", "sessions", ":id"], :ai_sessions_update},
    {:put, ["ai-command-center", "sessions", ":id", "messages"], :ai_sessions_update_messages},
    {:patch, ["ai-command-center", "sessions", ":id", "pin"], :ai_sessions_pin},
    {:delete, ["ai-command-center", "sessions", ":id"], :ai_sessions_delete},
    {:delete, ["ai-command-center", "sessions", ":id", "messages"], :ai_sessions_delete_messages},
    {:get, ["atlas-agent", "sessions"], :ai_sessions_list},
    {:post, ["atlas-agent", "sessions"], :ai_sessions_create},
    {:patch, ["atlas-agent", "sessions", ":id"], :ai_sessions_update},
    {:put, ["atlas-agent", "sessions", ":id", "messages"], :ai_sessions_update_messages},
    {:patch, ["atlas-agent", "sessions", ":id", "pin"], :ai_sessions_pin},
    {:delete, ["atlas-agent", "sessions", ":id"], :ai_sessions_delete},
    {:delete, ["atlas-agent", "sessions", ":id", "messages"], :ai_sessions_delete_messages},
    {:post, ["colony", "sso", "auto-join"], :sso_auto_join},
    {:get, ["community", "activities", "catalog"], :activities_catalog},
    {:get, ["community", "activities", "catalog", ":id"], :activities_catalog_by_id},
    {:get, ["community", "og-page"], :og_page},
    {:post, ["community", "activities", "catalog"], :activities_create},
    {:put, ["community", "activities", "catalog", ":id"], :activities_update},
    {:delete, ["community", "activities", "catalog", ":id"], :activities_delete},
    {:get, ["community", "quests"], :get_quests},
    {:post, ["community", "quests"], :create_quest},
    {:put, ["community", "quests", ":id"], :update_quest},
    {:delete, ["community", "quests", ":id"], :delete_quest},
    {:post, ["community", "quests", "accept"], :accept_quest},
    {:post, ["community", "quests", "progress"], :progress_quest},
    {:post, ["community", "quests", "claim"], :claim_quest},
    {:get, ["community", "quests", "claimed"], :get_claimed_quests},
    {:get, ["users", "me", "sessions"], :sessions_list},
    {:delete, ["users", "me", "sessions", ":id"], :sessions_delete},
    {:post, ["users", "me", "sessions", "revoke-others"], :sessions_revoke_others},
    {:get, ["users", "me", "2fa", "status"], :twofa_status},
    {:post, ["users", "me", "2fa", "setup"], :twofa_setup},
    {:post, ["users", "me", "2fa", "enable"], :twofa_enable},
    {:post, ["users", "me", "2fa", "disable"], :twofa_disable},
    {:get, ["users", "me", "2fa", "backup-codes"], :twofa_backup_codes},
    {:post, ["users", "me", "2fa", "backup-codes", "regenerate"], :twofa_regenerate}
  ]

  def routes, do: @routes

  def handlers do
    %{
      youtube_search: fn ctx ->
        AnticeilChatApi.Features.Community.YouTubeSearch.search(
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
          ctx.query["peerId"]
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
        AnticeilChatApi.Features.Community.Notifications.Preferences.get_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"]
        )
      end,
      update_channel_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.set_channel_notification_pref(
          ctx.user_id,
          ctx.params["channelId"],
          ctx.body
        )
      end,
      get_colony_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.get_colony_notification_pref(
          ctx.user_id,
          ctx.params["hubId"]
        )
      end,
      update_colony_notifications: fn ctx ->
        AnticeilChatApi.Features.Community.Notifications.Preferences.set_colony_notification_pref(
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
        E.GiftClaim.claim_gift(ctx.params["id"], ctx.body["userName"] || "You")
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
        AnticeilChatApi.Features.Community.Gifs.search_gifs(ctx.query["q"], ctx.query["limit"])
      end,
      discover_colonies: fn ctx ->
        E.DiscoverTemplates.get_discover_colonies(ctx.query, ctx.user_id)
      end,
      get_colony_webhooks: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.list_colony_webhooks(ctx.params["hubId"])
      end,
      create_colony_webhook: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.create_colony_webhook(%{
          colonyId: ctx.params["hubId"],
          channelId: ctx.body["channelId"],
          name: ctx.body["name"],
          avatarUrl: ctx.body["avatarUrl"],
          userId: ctx.user_id
        })
      end,
      update_colony_webhook: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.update_colony_webhook(%{
          colonyId: ctx.params["hubId"],
          webhookId: ctx.params["webhookId"],
          updates: %{
            name: ctx.body["name"],
            channelId: ctx.body["channelId"],
            avatarUrl: ctx.body["avatarUrl"],
            enabled: ctx.body["enabled"]
          }
        })
      end,
      regenerate_webhook_token: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.regenerate_webhook_token(%{
          colonyId: ctx.params["hubId"],
          webhookId: ctx.params["webhookId"]
        })
      end,
      delete_colony_webhook: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.delete_colony_webhook(%{
          colonyId: ctx.params["hubId"],
          webhookId: ctx.params["webhookId"]
        })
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
      update_access: fn ctx -> E.HubAccess.update_access(ctx.params["hubId"], ctx.body) end,
      get_applications: fn ctx ->
        E.HubAccess.get_applications(ctx.user_id, ctx.params["hubId"])
      end,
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
        room = E.CallRooms.get_room(channel_id)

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
      shop_items: fn ctx -> AnticeilChatApi.Features.Community.Shop.get_shop_items(ctx.query) end,
      create_shop_item: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.create_shop_item(ctx.user_id, ctx.body)
      end,
      delete_shop_item: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.delete_shop_item(
          ctx.user_id,
          ctx.params["itemId"]
        )
      end,
      shop_featured: fn _ctx -> AnticeilChatApi.Features.Community.Shop.get_shop_featured() end,
      update_shop_featured: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.update_shop_featured(ctx.user_id, ctx.body)
      end,
      shop_balance: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.get_shop_balance(ctx.user_id)
      end,
      shop_topup: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.topup_shop_balance(ctx.user_id, ctx.body)
      end,
      shop_purchase: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.purchase_shop_item(ctx.user_id, ctx.body)
      end,
      shop_inventory: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.get_shop_inventory(ctx.user_id)
      end,
      shop_wishlist: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.get_shop_wishlist(ctx.user_id)
      end,
      toggle_shop_wishlist: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.toggle_shop_wishlist(
          ctx.user_id,
          ctx.params["itemId"],
          ctx.body
        )
      end,
      equip_shop_item: fn ctx ->
        AnticeilChatApi.Features.Community.Shop.equip_item(ctx.user_id, ctx.body)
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
        AnticeilChatApi.Features.Users.ProfilePayload.get_user_profile(
          ctx.user_id,
          ctx.params["userId"]
        )
      end,
      update_user_profile: fn ctx ->
        AnticeilChatApi.Features.Users.ProfilePayload.update_user_profile(
          ctx.user_id,
          ctx.params["userId"],
          ctx.body
        )
      end,
      display_name_styles: fn _ctx -> E.DisplayStyles.get_display_name_styles() end,
      get_user_settings: fn ctx ->
        AnticeilChatApi.Features.Users.SettingsPayload.get_user_settings(
          ctx.user_id,
          ctx.params["userId"]
        )
      end,
      update_user_settings: fn ctx ->
        AnticeilChatApi.Features.Users.SettingsPayload.update_user_settings(
          ctx.user_id,
          ctx.params["userId"] || "me",
          ctx.body
        )
      end,
      user_data_export: fn ctx ->
        case AnticeilChatApi.Features.Users.DataExport.export_user_data(ctx.user_id) do
          {:ok, package, _filename} -> package
          other -> other
        end
      end,
      get_presence: fn ctx ->
        target =
          if ctx.params["userId"] in [nil, "", "me", "@me"],
            do: ctx.user_id,
            else: ctx.params["userId"]

        E.State.get_user_presence(target, ctx.user_id)
      end,
      update_presence: fn ctx ->
        result =
          E.State.set_user_presence_status(
            ctx.user_id,
            ctx.body["status"] || ctx.body["presence"] || "online",
            ctx.body["customText"]
          )

        %{success: true, result: result}
      end
    }
    |> Map.merge(%{
      get_my_webhooks: fn ctx ->
        AnticeilChatApi.Features.Community.Webhooks.list_my_webhooks(ctx.user_id)
      end,
      mutual_colonies: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.get_mutual_colonies(
          ctx.user_id,
          ctx.params["targetUserId"],
          ctx.user_id
        )
      end,
      get_pinned_friends: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.get_pinned_friends(ctx.user_id)
      end,
      toggle_pin_friend: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.toggle_pin_friend(
          ctx.user_id,
          ctx.params["friendId"]
        )
      end,
      get_chat_prefs: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.get_chat_prefs(ctx.user_id)
      end,
      update_chat_prefs_action: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.update_chat_prefs_action(
          ctx.user_id,
          ctx.body
        )
      end,
      create_chat_list: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.create_chat_list(
          ctx.user_id,
          ctx.body
        )
      end,
      update_chat_list: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.update_chat_list(
          ctx.user_id,
          ctx.params["listId"],
          ctx.body
        )
      end,
      delete_chat_list: fn ctx ->
        AnticeilChatApi.Features.Community.Engine.SocialPrefs.delete_chat_list(
          ctx.user_id,
          ctx.params["listId"]
        )
      end,
      get_connectors: fn ctx -> E.Connectors.get_connectors(ctx.user_id) end,
      create_connector: fn ctx -> E.ConnectorCreate.create_connector(ctx.user_id, ctx.body) end,
      update_connector: fn ctx ->
        E.Connectors.update_connector(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_connector: fn ctx -> E.Connectors.delete_connector(ctx.user_id, ctx.params["id"]) end,
      ai_sessions_list: fn ctx -> E.AiSessions.get_sessions(ctx.user_id) end,
      ai_sessions_create: fn ctx -> E.AiSessions.create_session(ctx.user_id, ctx.body) end,
      ai_sessions_update: fn ctx ->
        E.AiSessions.update_session(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      ai_sessions_update_messages: fn ctx ->
        E.AiSessions.update_session_messages(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      ai_sessions_pin: fn ctx ->
        E.AiSessions.pin_session(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      ai_sessions_delete: fn ctx -> E.AiSessions.delete_session(ctx.user_id, ctx.params["id"]) end,
      ai_sessions_delete_messages: fn ctx ->
        E.AiSessions.delete_session_messages(ctx.user_id, ctx.params["id"])
      end,
      sso_auto_join: fn ctx ->
        profile = E.Users.get_profile(ctx.user_id)
        email = to_string(profile["email"] || "")

        if email == "" or not String.contains?(email, "@") do
          %{success: false, joinedColonies: []}
        else
          %{
            success: true,
            joinedColonies:
              AnticeilChatApi.Features.Auth.Service.run_enterprise_domain_capture(
                ctx.user_id,
                email
              )
          }
        end
      end,
      activities_catalog: fn _ctx ->
        AnticeilChatApi.Features.Community.Activities.get_catalog()
      end,
      activities_catalog_by_id: fn ctx ->
        AnticeilChatApi.Features.Community.Activities.get_catalog_by_id(ctx.params["id"])
      end,
      og_page: fn ctx ->
        origin = "http://" <> to_string(ctx.headers["host"] || "localhost")
        app_id = ctx.query["app"] || ctx.query["activity"] || ""

        {:html,
         AnticeilChatApi.Features.Community.Activities.render_og_page(
           origin,
           "/community/og-page",
           app_id
         )}
      end,
      activities_create: fn ctx ->
        AnticeilChatApi.Features.Community.Activities.create_catalog_item(ctx.user_id, ctx.body)
      end,
      activities_update: fn ctx ->
        AnticeilChatApi.Features.Community.Activities.update_catalog_item(
          ctx.user_id,
          ctx.params["id"],
          ctx.body
        )
      end,
      activities_delete: fn ctx ->
        AnticeilChatApi.Features.Community.Activities.delete_catalog_item(
          ctx.user_id,
          ctx.params["id"]
        )
      end,
      sessions_list: fn ctx -> E.Sessions.get_user_sessions(ctx.user_id, ctx.headers) end,
      sessions_delete: fn ctx -> E.Sessions.delete_session(ctx.user_id, ctx.params["id"]) end,
      sessions_revoke_others: fn ctx -> E.Sessions.revoke_other_sessions(ctx.user_id) end,
      twofa_status: fn ctx -> AnticeilChatApi.Features.Users.TwoFactor.get_status(ctx.user_id) end,
      twofa_setup: fn ctx ->
        AnticeilChatApi.Features.Users.TwoFactor.setup(ctx.user_id, ctx.body["email"])
      end,
      twofa_enable: fn ctx ->
        AnticeilChatApi.Features.Users.TwoFactor.enable(ctx.user_id, ctx.body["code"])
      end,
      twofa_disable: fn ctx -> AnticeilChatApi.Features.Users.TwoFactor.disable(ctx.user_id) end,
      twofa_backup_codes: fn ctx ->
        AnticeilChatApi.Features.Users.TwoFactor.get_backup_codes(ctx.user_id)
      end,
      twofa_regenerate: fn ctx ->
        AnticeilChatApi.Features.Users.TwoFactor.regenerate_backup_codes(ctx.user_id)
      end
    })
  end

  def match(method, segments) when is_list(segments) do
    method = method |> to_string() |> String.downcase()

    Enum.find_value(@routes, fn {route_method, pattern, handler} ->
      if to_string(route_method) == method do
        case match_segments(pattern, segments, %{}) do
          {:ok, params} -> {handler, params}
          :error -> nil
        end
      end
    end)
  end

  defp match_segments([], [], params), do: {:ok, params}

  defp match_segments([segment | rest_pattern], [segment | rest_path], params) do
    match_segments(rest_pattern, rest_path, params)
  end

  defp match_segments([param | rest_pattern], [value | rest_path], params) do
    if String.starts_with?(param, ":") do
      match_segments(
        rest_pattern,
        rest_path,
        Map.put(params, String.trim_leading(param, ":"), value)
      )
    else
      :error
    end
  end

  defp match_segments(_, _, _), do: :error
end
