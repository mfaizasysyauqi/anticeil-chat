defmodule AnticeilChatApiWeb.Router do
  use AnticeilChatApiWeb, :router

  pipeline :api do
    plug(:accepts, ["json"])
  end

  scope "/", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/api/v1/chat-api/health", HealthController, :show)
    get("/v1/chat-api/health", HealthController, :show)
    get("/api/guilds/:id/widget.json", CommunityWidgetController, :widget_json)
    get("/widget", CommunityWidgetController, :widget_html)
    get("/api/socket.io", SocketIOController, :handle)
    post("/api/socket.io", SocketIOController, :handle)
    get("/ws/copilot", CopilotWebsocketController, :upgrade)
    get("/api/ws/copilot", CopilotWebsocketController, :upgrade)
  end

  scope "/v1/users", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/me", UsersController, :me)
    get("/", UsersController, :index)
    get("/username-availability", UsersController, :username_availability)
    patch("/me/username", UsersController, :update_username)
    post("/me/username", UsersController, :update_username)
    patch("/me/display-name", UsersController, :update_display_name)
    post("/me/display-name", UsersController, :update_display_name)
    post("/me/password", UsersController, :update_password)
    patch("/me/email", UsersController, :update_email)
    post("/me/email", UsersController, :update_email)
    post("/me/disable", UsersController, :disable)
    delete("/me", UsersController, :delete_me)
    get("/me/overlay/reports", OverlayController, :index)
    post("/me/overlay/reports", OverlayController, :create)
    get("/me/badges", BadgesController, :me)
    get("/:userId/badges", BadgesController, :for_user)
    put("/me/badges/preferences", BadgesController, :update_preferences)
    post("/me/badges/seen", BadgesController, :mark_seen)
    post("/me/badges/telemetry", BadgesController, :telemetry)
    get("/me/family", FamilyController, :state)
    post("/me/family/invite-code/regenerate", FamilyController, :regenerate_invite_code)
    post("/me/family/connect", FamilyController, :connect)
    post("/me/family/requests/:linkId/respond", FamilyController, :respond)
    put("/me/family/settings", FamilyController, :update_settings)
    delete("/me/family/connections/:connectionId", FamilyController, :remove_connection)
    get("/me/family/activity/:memberId", FamilyController, :activity)
    put("/me/family/controls/:teenId", FamilyController, :controls)
    post("/me/family/screen-time/ping", FamilyController, :screen_time_ping)
    post("/me/family/reports", FamilyController, :create_report)
    post("/me/family/digest/send", FamilyController, :send_digest)
    get("/me/ai-credits", CommunityAiController, :ai_credits)
    post("/me/ai-credits/consume", CommunityAiController, :consume_credits)
    get("/me/atlas-workspace", CommunityAiController, :get_workspace)
    put("/me/atlas-workspace", CommunityAiController, :put_workspace)
    get("/me/standing", CommunityAccountController, :standing)
    get("/me/authorized-apps", CommunityAccountController, :authorized_apps)
    delete("/me/authorized-apps/:appId", CommunityAccountController, :delete_authorized_app)
  end

  scope "/api/v1/users", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/me", UsersController, :me)
    get("/", UsersController, :index)
    get("/username-availability", UsersController, :username_availability)
    patch("/me/username", UsersController, :update_username)
    post("/me/username", UsersController, :update_username)
    patch("/me/display-name", UsersController, :update_display_name)
    post("/me/display-name", UsersController, :update_display_name)
    post("/me/password", UsersController, :update_password)
    patch("/me/email", UsersController, :update_email)
    post("/me/email", UsersController, :update_email)
    post("/me/disable", UsersController, :disable)
    delete("/me", UsersController, :delete_me)
    get("/me/overlay/reports", OverlayController, :index)
    post("/me/overlay/reports", OverlayController, :create)
    get("/me/badges", BadgesController, :me)
    get("/:userId/badges", BadgesController, :for_user)
    put("/me/badges/preferences", BadgesController, :update_preferences)
    post("/me/badges/seen", BadgesController, :mark_seen)
    post("/me/badges/telemetry", BadgesController, :telemetry)
    get("/me/family", FamilyController, :state)
    post("/me/family/invite-code/regenerate", FamilyController, :regenerate_invite_code)
    post("/me/family/connect", FamilyController, :connect)
    post("/me/family/requests/:linkId/respond", FamilyController, :respond)
    put("/me/family/settings", FamilyController, :update_settings)
    delete("/me/family/connections/:connectionId", FamilyController, :remove_connection)
    get("/me/family/activity/:memberId", FamilyController, :activity)
    put("/me/family/controls/:teenId", FamilyController, :controls)
    post("/me/family/screen-time/ping", FamilyController, :screen_time_ping)
    post("/me/family/reports", FamilyController, :create_report)
    post("/me/family/digest/send", FamilyController, :send_digest)
    get("/me/ai-credits", CommunityAiController, :ai_credits)
    post("/me/ai-credits/consume", CommunityAiController, :consume_credits)
    get("/me/atlas-workspace", CommunityAiController, :get_workspace)
    put("/me/atlas-workspace", CommunityAiController, :put_workspace)
    get("/me/standing", CommunityAccountController, :standing)
    get("/me/authorized-apps", CommunityAccountController, :authorized_apps)
    delete("/me/authorized-apps/:appId", CommunityAccountController, :delete_authorized_app)
  end

  scope "/v1/connectors/github", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/status", ConnectorsController, :status)
    post("/authorize-init", ConnectorsController, :authorize_init)
    get("/authorize", ConnectorsController, :authorize)
    get("/callback", ConnectorsController, :callback)
    delete("/", ConnectorsController, :disconnect)
    post("/mcp", ConnectorsController, :mcp)
  end

  scope "/api/v1/connectors/github", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/status", ConnectorsController, :status)
    post("/authorize-init", ConnectorsController, :authorize_init)
    get("/authorize", ConnectorsController, :authorize)
    get("/callback", ConnectorsController, :callback)
    delete("/", ConnectorsController, :disconnect)
    post("/mcp", ConnectorsController, :mcp)
  end

  scope "/v1/community", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/media/retention-status", MediaController, :retention_status)
    post("/upload", MediaController, :upload)
    get("/media/:s3Key", MediaController, :media)
    post("/channels/:channelId/livekit-token", VoiceController, :livekit_token)
  end

  scope "/api/v1/community", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/media/retention-status", MediaController, :retention_status)
    post("/upload", MediaController, :upload)
    get("/media/:s3Key", MediaController, :media)
    post("/channels/:channelId/livekit-token", VoiceController, :livekit_token)
  end

  scope "/v1/colony", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/media/retention-status", MediaController, :retention_status)
    post("/upload", MediaController, :upload)
    get("/media/:s3Key", MediaController, :media)
    post("/channels/:channelId/livekit-token", VoiceController, :livekit_token)
  end

  scope "/api/v1/colony", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/media/retention-status", MediaController, :retention_status)
    post("/upload", MediaController, :upload)
    get("/media/:s3Key", MediaController, :media)
    post("/channels/:channelId/livekit-token", VoiceController, :livekit_token)
  end

  scope "/v1/chat", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/translate/status", TranslationController, :status)
    post("/translate", TranslationController, :translate)
  end

  scope "/api/v1/chat", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/translate/status", TranslationController, :status)
    post("/translate", TranslationController, :translate)
  end

  scope "/v1/colony", AnticeilChatApiWeb do
    pipe_through(:api)

    post(
      "/colonies/:colonyId/channels/:channelId/auto-translate",
      TranslationController,
      :toggle_auto_translate
    )
  end

  scope "/api/v1/colony", AnticeilChatApiWeb do
    pipe_through(:api)

    post(
      "/colonies/:colonyId/channels/:channelId/auto-translate",
      TranslationController,
      :toggle_auto_translate
    )
  end

  scope "/v1/atlas-voice", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/capabilities", VoiceController, :capabilities)
    post("/transcribe", VoiceController, :transcribe)
    post("/tts", VoiceController, :tts)
    get("/dub/state", VoiceController, :dub_state)
    put("/dub/preferences", VoiceController, :dub_update_preferences)
    post("/dub/translate", VoiceController, :dub_translate)
    delete("/dub/entries/:id", VoiceController, :dub_delete_entry)
    delete("/dub/entries", VoiceController, :dub_clear_entries)
    get("/interview/state", VoiceController, :interview_state)
    put("/interview/context", VoiceController, :interview_update_context)
    post("/interview/answer", VoiceController, :interview_answer)
    delete("/interview/entries/:id", VoiceController, :interview_delete_entry)
    delete("/interview/entries", VoiceController, :interview_clear_entries)
  end

  scope "/api/v1/atlas-voice", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/capabilities", VoiceController, :capabilities)
    post("/transcribe", VoiceController, :transcribe)
    post("/tts", VoiceController, :tts)
    get("/dub/state", VoiceController, :dub_state)
    put("/dub/preferences", VoiceController, :dub_update_preferences)
    post("/dub/translate", VoiceController, :dub_translate)
    delete("/dub/entries/:id", VoiceController, :dub_delete_entry)
    delete("/dub/entries", VoiceController, :dub_clear_entries)
    get("/interview/state", VoiceController, :interview_state)
    put("/interview/context", VoiceController, :interview_update_context)
    post("/interview/answer", VoiceController, :interview_answer)
    delete("/interview/entries/:id", VoiceController, :interview_delete_entry)
    delete("/interview/entries", VoiceController, :interview_clear_entries)
  end

  scope "/v1/billing", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/subscriptions", BillingController, :get_subscription)
    post("/subscriptions", BillingController, :create_subscription)
    post("/subscriptions/cancel", BillingController, :cancel_subscription)
    post("/subscriptions/resume", BillingController, :resume_subscription)
    post("/subscriptions/reward-choice", BillingController, :reward_choice)
    get("/credits", BillingController, :credits)
    post("/credits/:id/apply", BillingController, :apply_credit)
    get("/payment-methods", BillingController, :payment_methods)
    post("/payment-methods", BillingController, :create_payment_method)
    patch("/payment-methods/:id", BillingController, :update_payment_method)
    delete("/payment-methods/:id", BillingController, :delete_payment_method)
    get("/transactions", BillingController, :transactions)
    post("/transactions/:id/verify", BillingGatewayController, :verify_transaction)
    post("/transactions/:id/cancel", BillingGatewayController, :cancel_transaction)
    post("/mayar-checkout", BillingGatewayController, :mayar_checkout)
    post("/mayar-verify", BillingGatewayController, :mayar_verify)
    post("/mayar-webhook", BillingGatewayController, :mayar_webhook)
    get("/mayar-webhook", BillingGatewayController, :mayar_webhook)
    post("/midtrans-token", BillingGatewayController, :midtrans_token)
    post("/midtrans-verify", BillingGatewayController, :midtrans_verify)
    post("/midtrans-notification", BillingGatewayController, :midtrans_webhook)
    post("/midtrans-webhook", BillingGatewayController, :midtrans_webhook)
    get("/gifts", GiftsController, :index)
    post("/gifts/redeem", GiftsController, :redeem)
  end

  scope "/api/v1/billing", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/subscriptions", BillingController, :get_subscription)
    post("/subscriptions", BillingController, :create_subscription)
    post("/subscriptions/cancel", BillingController, :cancel_subscription)
    post("/subscriptions/resume", BillingController, :resume_subscription)
    post("/subscriptions/reward-choice", BillingController, :reward_choice)
    get("/credits", BillingController, :credits)
    post("/credits/:id/apply", BillingController, :apply_credit)
    get("/payment-methods", BillingController, :payment_methods)
    post("/payment-methods", BillingController, :create_payment_method)
    patch("/payment-methods/:id", BillingController, :update_payment_method)
    delete("/payment-methods/:id", BillingController, :delete_payment_method)
    get("/transactions", BillingController, :transactions)
    post("/transactions/:id/verify", BillingGatewayController, :verify_transaction)
    post("/transactions/:id/cancel", BillingGatewayController, :cancel_transaction)
    post("/mayar-checkout", BillingGatewayController, :mayar_checkout)
    post("/mayar-verify", BillingGatewayController, :mayar_verify)
    post("/mayar-webhook", BillingGatewayController, :mayar_webhook)
    get("/mayar-webhook", BillingGatewayController, :mayar_webhook)
    post("/midtrans-token", BillingGatewayController, :midtrans_token)
    post("/midtrans-verify", BillingGatewayController, :midtrans_verify)
    post("/midtrans-notification", BillingGatewayController, :midtrans_webhook)
    post("/midtrans-webhook", BillingGatewayController, :midtrans_webhook)
    get("/gifts", GiftsController, :index)
    post("/gifts/redeem", GiftsController, :redeem)
  end

  scope "/v1/copilot", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/state", CopilotController, :state)
    post("/parse-cv", CopilotController, :parse_cv)
    put("/cv", CopilotController, :update_cv)
    post("/sessions/start", CopilotController, :start_session)
    post("/sessions/:id/heartbeat", CopilotController, :heartbeat)
    post("/sessions/:id/end", CopilotController, :end_session)
    post("/warmup/turn", CopilotController, :warmup_turn)
    post("/turn/interviewer", CopilotController, :interviewer_turn)
    post("/turn/applicant", CopilotController, :applicant_turn)
    post("/voices/clone", CopilotController, :clone_voice)
    delete("/voices/:id", CopilotController, :delete_voice)
    post("/topup/checkout", CopilotController, :topup_checkout)
    post("/topup/verify", CopilotController, :topup_verify)
  end

  scope "/api/v1/copilot", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/state", CopilotController, :state)
    post("/parse-cv", CopilotController, :parse_cv)
    put("/cv", CopilotController, :update_cv)
    post("/sessions/start", CopilotController, :start_session)
    post("/sessions/:id/heartbeat", CopilotController, :heartbeat)
    post("/sessions/:id/end", CopilotController, :end_session)
    post("/warmup/turn", CopilotController, :warmup_turn)
    post("/turn/interviewer", CopilotController, :interviewer_turn)
    post("/turn/applicant", CopilotController, :applicant_turn)
    post("/voices/clone", CopilotController, :clone_voice)
    delete("/voices/:id", CopilotController, :delete_voice)
    post("/topup/checkout", CopilotController, :topup_checkout)
    post("/topup/verify", CopilotController, :topup_verify)
  end

  scope "/copilot", AnticeilChatApiWeb do
    pipe_through(:api)

    post("/parse-cv", CopilotController, :parse_cv)
  end

  scope "/api/copilot", AnticeilChatApiWeb do
    pipe_through(:api)

    post("/parse-cv", CopilotController, :parse_cv)
  end

  scope "/v1/colony/colonies", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_get)
    post("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_post)
    post("/:id/verify-domain", CommunityInvitesController, :verify_domain)
    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/api/v1/colony/colonies", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_get)
    post("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_post)
    post("/:id/verify-domain", CommunityInvitesController, :verify_domain)
    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/v1/colonies", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/api/v1/colonies", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/v1", AnticeilChatApiWeb do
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

  scope "/api/v1", AnticeilChatApiWeb do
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

  scope "/v1", AnticeilChatApiWeb do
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
    put("/colonies/:colonyId/webhooks/:webhookId", CommunityChannelsController, :update_webhook)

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

  scope "/api/v1", AnticeilChatApiWeb do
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
    put("/colonies/:colonyId/webhooks/:webhookId", CommunityChannelsController, :update_webhook)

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

  scope "/v1/authn", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/federated/login", AuthController, :federated_login)
    post("/federated/claim", AuthController, :federated_claim)
    post("/sign-in", AuthController, :sign_in)
    post("/sign-up", AuthController, :sign_up)
    post("/qr/ticket", AuthController, :qr_ticket)
    get("/qr/ticket/:ticketId", AuthController, :qr_ticket_status)
    post("/qr/authorize", AuthController, :qr_authorize)
  end

  scope "/api/v1/authn", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/federated/login", AuthController, :federated_login)
    post("/federated/claim", AuthController, :federated_claim)
    post("/sign-in", AuthController, :sign_in)
    post("/sign-up", AuthController, :sign_up)
    post("/qr/ticket", AuthController, :qr_ticket)
    get("/qr/ticket/:ticketId", AuthController, :qr_ticket_status)
    post("/qr/authorize", AuthController, :qr_authorize)
  end

  scope "/v1/authentication", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/federated/login", AuthController, :federated_login)
    post("/federated/claim", AuthController, :federated_claim)
    post("/sign-in", AuthController, :sign_in)
    post("/sign-up", AuthController, :sign_up)
    post("/qr/ticket", AuthController, :qr_ticket)
    get("/qr/ticket/:ticketId", AuthController, :qr_ticket_status)
    post("/qr/authorize", AuthController, :qr_authorize)
  end

  scope "/api/v1/authentication", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/federated/login", AuthController, :federated_login)
    post("/federated/claim", AuthController, :federated_claim)
    post("/sign-in", AuthController, :sign_in)
    post("/sign-up", AuthController, :sign_up)
    post("/qr/ticket", AuthController, :qr_ticket)
    get("/qr/ticket/:ticketId", AuthController, :qr_ticket_status)
    post("/qr/authorize", AuthController, :qr_authorize)
  end

  scope "/v1", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/*rest", EngineDispatchController, :dispatch)
    post("/*rest", EngineDispatchController, :dispatch)
    put("/*rest", EngineDispatchController, :dispatch)
    patch("/*rest", EngineDispatchController, :dispatch)
    delete("/*rest", EngineDispatchController, :dispatch)
  end

  scope "/api/v1", AnticeilChatApiWeb do
    pipe_through(:api)

    get("/*rest", EngineDispatchController, :dispatch)
    post("/*rest", EngineDispatchController, :dispatch)
    put("/*rest", EngineDispatchController, :dispatch)
    patch("/*rest", EngineDispatchController, :dispatch)
    delete("/*rest", EngineDispatchController, :dispatch)
  end
end
