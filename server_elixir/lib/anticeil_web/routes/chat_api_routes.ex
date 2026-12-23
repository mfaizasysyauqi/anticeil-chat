defmodule AnticeilWeb.Routes.ChatApiRoutes do
  @moduledoc "Blok route HTTP eksplisit untuk API chat/community."

  defmacro routes do
    quote do
      scope "/v1", AnticeilWeb do
        pipe_through(:api)

        patch("/colony/messages/:messageId", CommunityMessagesController, :edit_message)
        patch("/community/messages/:messageId", CommunityMessagesController, :edit_message)
        post("/colony/messages/:messageId/poll-vote", CommunityMessagesController, :poll_vote)
        post("/community/messages/:messageId/poll-vote", CommunityMessagesController, :poll_vote)
        post("/colony/messages/:messageId/report", CommunityMessagesController, :report)
        post("/messages/:messageId/report", CommunityMessagesController, :report)
        get("/colonies/:hubId/reports", CommunityMessagesController, :list_reports)
        patch("/colonies/:hubId/reports/:reportId", CommunityMessagesController, :resolve_report)
        get("/colony/colonies/:hubId/reports", CommunityMessagesController, :list_reports)

        patch(
          "/colony/colonies/:hubId/reports/:reportId",
          CommunityMessagesController,
          :resolve_report
        )

        post("/atlas/ai/chat", CommunityAiController, :atlas_chat)
        get("/colony/announcement-channels", CommunityFollowsController, :announcement_channels)
        get("/colonies/announcement-channels", CommunityFollowsController, :announcement_channels)
        get("/colonies/:colonyId/followed-channels", CommunityFollowsController, :list_followed)

        put(
          "/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :update_followed
        )

        post(
          "/colonies/:colonyId/followed-channels/:followId/test",
          CommunityFollowsController,
          :test_followed
        )

        delete(
          "/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :delete_followed
        )

        get(
          "/colony/colonies/:colonyId/followed-channels",
          CommunityFollowsController,
          :list_followed
        )

        put(
          "/colony/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :update_followed
        )

        post(
          "/colony/colonies/:colonyId/followed-channels/:followId/test",
          CommunityFollowsController,
          :test_followed
        )

        delete(
          "/colony/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :delete_followed
        )

        post("/channels/:channelId/follow", CommunityFollowsController, :follow_channel)
        post("/colony/channels/:channelId/follow", CommunityFollowsController, :follow_channel)
        post("/community/slash-command", CommunityCommandsController, :slash_command)
        post("/channels/:channelId/soundboard", CommunityCommandsController, :soundboard)
        post("/community/shop/gift", CommunityGiftController, :send_shop_gift)
        post("/colony/shop/gift", CommunityGiftController, :send_shop_gift)
        post("/billing/enterprise-inquiry", CommunityGiftController, :enterprise_inquiry)
        put("/community/shop/items/:itemId", CommunityShopGamesController, :update_shop_item)
        get("/community/games", CommunityShopGamesController, :games_index)
        post("/community/games", CommunityShopGamesController, :create_game)
        put("/community/games/:id", CommunityShopGamesController, :update_game)
        delete("/community/games/:id", CommunityShopGamesController, :delete_game)
        get("/community/activity", CommunityShopGamesController, :get_activity)
        put("/community/activity", CommunityShopGamesController, :put_activity)
        put("/community/activity/heartbeat", CommunityShopGamesController, :touch_activity)

        delete(
          "/community/message-requests/:id",
          CommunityShopGamesController,
          :delete_message_request
        )

        delete("/community/notifications/:id", CommunityShopGamesController, :delete_notification)
        delete("/notifications/:id", CommunityShopGamesController, :delete_notification)
        delete("/community/notifications", CommunityShopGamesController, :clear_notifications)
        delete("/notifications", CommunityShopGamesController, :clear_notifications)
        get("/colonies/:id/widget.json", CommunityWidgetController, :widget_json)
        get("/colony/colonies/:id/widget.json", CommunityWidgetController, :widget_json)
        get("/colonies/:id/activity-feed", CommunityWidgetController, :activity_feed)
        get("/colony/colonies/:id/activity-feed", CommunityWidgetController, :activity_feed)
      end

      scope "/api/v1", AnticeilWeb do
        pipe_through(:api)

        patch("/colony/messages/:messageId", CommunityMessagesController, :edit_message)
        patch("/community/messages/:messageId", CommunityMessagesController, :edit_message)
        post("/colony/messages/:messageId/poll-vote", CommunityMessagesController, :poll_vote)
        post("/community/messages/:messageId/poll-vote", CommunityMessagesController, :poll_vote)
        post("/colony/messages/:messageId/report", CommunityMessagesController, :report)
        post("/messages/:messageId/report", CommunityMessagesController, :report)
        get("/colonies/:hubId/reports", CommunityMessagesController, :list_reports)
        patch("/colonies/:hubId/reports/:reportId", CommunityMessagesController, :resolve_report)
        get("/colony/colonies/:hubId/reports", CommunityMessagesController, :list_reports)

        patch(
          "/colony/colonies/:hubId/reports/:reportId",
          CommunityMessagesController,
          :resolve_report
        )

        post("/atlas/ai/chat", CommunityAiController, :atlas_chat)
        get("/colony/announcement-channels", CommunityFollowsController, :announcement_channels)
        get("/colonies/announcement-channels", CommunityFollowsController, :announcement_channels)
        get("/colonies/:colonyId/followed-channels", CommunityFollowsController, :list_followed)

        put(
          "/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :update_followed
        )

        post(
          "/colonies/:colonyId/followed-channels/:followId/test",
          CommunityFollowsController,
          :test_followed
        )

        delete(
          "/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :delete_followed
        )

        get(
          "/colony/colonies/:colonyId/followed-channels",
          CommunityFollowsController,
          :list_followed
        )

        put(
          "/colony/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :update_followed
        )

        post(
          "/colony/colonies/:colonyId/followed-channels/:followId/test",
          CommunityFollowsController,
          :test_followed
        )

        delete(
          "/colony/colonies/:colonyId/followed-channels/:followId",
          CommunityFollowsController,
          :delete_followed
        )

        post("/channels/:channelId/follow", CommunityFollowsController, :follow_channel)
        post("/colony/channels/:channelId/follow", CommunityFollowsController, :follow_channel)
        post("/community/slash-command", CommunityCommandsController, :slash_command)
        post("/channels/:channelId/soundboard", CommunityCommandsController, :soundboard)
        post("/community/shop/gift", CommunityGiftController, :send_shop_gift)
        post("/colony/shop/gift", CommunityGiftController, :send_shop_gift)
        post("/billing/enterprise-inquiry", CommunityGiftController, :enterprise_inquiry)
        put("/community/shop/items/:itemId", CommunityShopGamesController, :update_shop_item)
        get("/community/games", CommunityShopGamesController, :games_index)
        post("/community/games", CommunityShopGamesController, :create_game)
        put("/community/games/:id", CommunityShopGamesController, :update_game)
        delete("/community/games/:id", CommunityShopGamesController, :delete_game)
        get("/community/activity", CommunityShopGamesController, :get_activity)
        put("/community/activity", CommunityShopGamesController, :put_activity)
        put("/community/activity/heartbeat", CommunityShopGamesController, :touch_activity)

        delete(
          "/community/message-requests/:id",
          CommunityShopGamesController,
          :delete_message_request
        )

        delete("/community/notifications/:id", CommunityShopGamesController, :delete_notification)
        delete("/notifications/:id", CommunityShopGamesController, :delete_notification)
        delete("/community/notifications", CommunityShopGamesController, :clear_notifications)
        delete("/notifications", CommunityShopGamesController, :clear_notifications)
        get("/colonies/:id/widget.json", CommunityWidgetController, :widget_json)
        get("/colony/colonies/:id/widget.json", CommunityWidgetController, :widget_json)
        get("/colonies/:id/activity-feed", CommunityWidgetController, :activity_feed)
        get("/colony/colonies/:id/activity-feed", CommunityWidgetController, :activity_feed)
      end

      scope "/v1", AnticeilWeb do
        pipe_through(:api)

        put(
          "/colony/channels/:channelId/threads/:threadId",
          CommunityChannelsController,
          :update_thread
        )

        delete(
          "/colony/channels/:channelId/threads/:threadId",
          CommunityChannelsController,
          :delete_thread
        )

        get("/colony/channels/:channelId/stage", CommunityChannelsController, :get_stage)
        post("/colony/channels/:channelId/stage/start", CommunityChannelsController, :stage_start)
        post("/colony/channels/:channelId/stage/end", CommunityChannelsController, :stage_end)
        put("/colony/channels/:channelId/stage/topic", CommunityChannelsController, :stage_topic)

        post(
          "/colony/channels/:channelId/stage/hand-raise",
          CommunityChannelsController,
          :stage_hand_raise
        )

        get("/channels/:channelId/kanban", CommunityChannelsController, :get_kanban)
        put("/channels/:channelId/kanban", CommunityChannelsController, :put_kanban)
        get("/colony/channels/:channelId/kanban", CommunityChannelsController, :get_kanban)
        put("/colony/channels/:channelId/kanban", CommunityChannelsController, :put_kanban)
        get("/colony/channels/:channelId/live-location", LiveLocationController, :index)
        post("/colony/channels/:channelId/live-location", LiveLocationController, :start)
        put("/colony/channels/:channelId/live-location/:id", LiveLocationController, :update)
        delete("/colony/channels/:channelId/live-location/:id", LiveLocationController, :stop)
        get("/users/:targetUserId/note", CommunityChannelsController, :get_note)
        put("/users/:targetUserId/note", CommunityChannelsController, :put_note)
        get("/colony/users/:targetUserId/note", CommunityChannelsController, :get_note)
        put("/colony/users/:targetUserId/note", CommunityChannelsController, :put_note)

        put(
          "/colonies/:hubId/members/:userId/nickname",
          CommunityChannelsController,
          :update_nickname
        )

        put(
          "/colony/colonies/:hubId/members/:userId/nickname",
          CommunityChannelsController,
          :update_nickname
        )

        post("/colonies/:hubId/members/prune", CommunityChannelsController, :prune_members)
        post("/colony/colonies/:hubId/members/prune", CommunityChannelsController, :prune_members)

        put(
          "/colonies/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colonies/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put(
          "/colony/colonies/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colony/colonies/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put("/hubs/:colonyId/webhooks/:webhookId", CommunityChannelsController, :update_webhook)

        post(
          "/hubs/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put(
          "/colony/hubs/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colony/hubs/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )
      end

      scope "/api/v1", AnticeilWeb do
        pipe_through(:api)

        put(
          "/colony/channels/:channelId/threads/:threadId",
          CommunityChannelsController,
          :update_thread
        )

        delete(
          "/colony/channels/:channelId/threads/:threadId",
          CommunityChannelsController,
          :delete_thread
        )

        get("/colony/channels/:channelId/stage", CommunityChannelsController, :get_stage)
        post("/colony/channels/:channelId/stage/start", CommunityChannelsController, :stage_start)
        post("/colony/channels/:channelId/stage/end", CommunityChannelsController, :stage_end)
        put("/colony/channels/:channelId/stage/topic", CommunityChannelsController, :stage_topic)

        post(
          "/colony/channels/:channelId/stage/hand-raise",
          CommunityChannelsController,
          :stage_hand_raise
        )

        get("/channels/:channelId/kanban", CommunityChannelsController, :get_kanban)
        put("/channels/:channelId/kanban", CommunityChannelsController, :put_kanban)
        get("/colony/channels/:channelId/kanban", CommunityChannelsController, :get_kanban)
        put("/colony/channels/:channelId/kanban", CommunityChannelsController, :put_kanban)
        get("/colony/channels/:channelId/live-location", LiveLocationController, :index)
        post("/colony/channels/:channelId/live-location", LiveLocationController, :start)
        put("/colony/channels/:channelId/live-location/:id", LiveLocationController, :update)
        delete("/colony/channels/:channelId/live-location/:id", LiveLocationController, :stop)
        get("/users/:targetUserId/note", CommunityChannelsController, :get_note)
        put("/users/:targetUserId/note", CommunityChannelsController, :put_note)
        get("/colony/users/:targetUserId/note", CommunityChannelsController, :get_note)
        put("/colony/users/:targetUserId/note", CommunityChannelsController, :put_note)

        put(
          "/colonies/:hubId/members/:userId/nickname",
          CommunityChannelsController,
          :update_nickname
        )

        put(
          "/colony/colonies/:hubId/members/:userId/nickname",
          CommunityChannelsController,
          :update_nickname
        )

        post("/colonies/:hubId/members/prune", CommunityChannelsController, :prune_members)
        post("/colony/colonies/:hubId/members/prune", CommunityChannelsController, :prune_members)

        put(
          "/colonies/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colonies/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put(
          "/colony/colonies/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colony/colonies/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put("/hubs/:colonyId/webhooks/:webhookId", CommunityChannelsController, :update_webhook)

        post(
          "/hubs/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )

        put(
          "/colony/hubs/:colonyId/webhooks/:webhookId",
          CommunityChannelsController,
          :update_webhook
        )

        post(
          "/colony/hubs/:colonyId/webhooks/:webhookId/regenerate-token",
          CommunityChannelsController,
          :regenerate_webhook_token
        )
      end
    end
  end
end
