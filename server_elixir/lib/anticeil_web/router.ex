defmodule AnticeilWeb.Router do
  use AnticeilWeb, :router

  alias AnticeilWeb.Routes.{ChatApiRoutes, EngineDispatchRoutes}
  require AnticeilWeb.Routes.{ChatApiRoutes, EngineDispatchRoutes}

  alias Anticeil.Features.Overlay.Presentation.Routes.OverlayRoutes
  alias Anticeil.Features.Connectors.Presentation.Routes.ConnectorsRoutes
  require Anticeil.Features.Connectors.Presentation.Routes.ConnectorsRoutes
  alias Anticeil.Features.Auth.Presentation.Routes.AuthRoutes
  alias Anticeil.Features.Studio.Presentation.Routes.StudioRoutes
  alias Anticeil.Features.Billing.Presentation.Routes.BillingRoutes
  alias Anticeil.Features.Community.Presentation.Routes.CommunityAccountRoutes
  alias Anticeil.Features.Copilot.Presentation.Routes.CopilotRoutes
  alias Anticeil.Features.Voice.Presentation.Routes.VoiceRoutes
  alias Anticeil.Features.Media.Presentation.Routes.MediaRoutes
  alias Anticeil.Features.Users.Presentation.Routes.UsersRoutes
  alias Anticeil.Features.Badges.Presentation.Routes.BadgeRoutes
  alias Anticeil.Features.Family.Presentation.Routes.FamilyRoutes
  alias Anticeil.Features.Chat.Presentation.Routes.TranslationRoutes
  require Anticeil.Features.Auth.Presentation.Routes.AuthRoutes
  require Anticeil.Features.Studio.Presentation.Routes.StudioRoutes
  require Anticeil.Features.Billing.Presentation.Routes.BillingRoutes
  require Anticeil.Features.Community.Presentation.Routes.CommunityAccountRoutes
  require Anticeil.Features.Copilot.Presentation.Routes.CopilotRoutes
  require Anticeil.Features.Voice.Presentation.Routes.VoiceRoutes
  require Anticeil.Features.Media.Presentation.Routes.MediaRoutes
  require Anticeil.Features.Users.Presentation.Routes.UsersRoutes
  require Anticeil.Features.Badges.Presentation.Routes.BadgeRoutes
  require Anticeil.Features.Family.Presentation.Routes.FamilyRoutes
  require Anticeil.Features.Chat.Presentation.Routes.TranslationRoutes
  require Anticeil.Features.Overlay.Presentation.Routes.OverlayRoutes

  pipeline :api do
    plug(:accepts, ["json"])
  end

  scope "/", AnticeilWeb do
    pipe_through(:api)

    get("/api/v1/chat-api/health", HealthController, :show)
    get("/v1/chat-api/health", HealthController, :show)
    get("/v1/app/versions", AppVersionController, :show)
    get("/api/v1/app/versions", AppVersionController, :show)
    get("/api/guilds/:id/widget.json", CommunityWidgetController, :widget_json)
    get("/widget", CommunityWidgetController, :widget_html)
    get("/api/socket.io", SocketIOController, :handle)
    post("/api/socket.io", SocketIOController, :handle)
    get("/ws/copilot", CopilotWebsocketController, :upgrade)
    get("/api/ws/copilot", CopilotWebsocketController, :upgrade)
  end

  scope "/.well-known" do
    get(
      "/oauth-protected-resource",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :protected_resource_metadata
    )

    get(
      "/oauth-protected-resource/*rest",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :protected_resource_metadata
    )

    get(
      "/oauth-authorization-server",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorization_server_metadata
    )

    get(
      "/oauth-authorization-server/*rest",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorization_server_metadata
    )

    get(
      "/openid-configuration",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorization_server_metadata
    )

    get(
      "/openid-configuration/*rest",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorization_server_metadata
    )
  end

  scope "/api/v1/mcp/oauth" do
    post(
      "/register",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :register
    )

    get(
      "/authorize",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorize
    )

    post(
      "/authorize",
      Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController,
      :authorize
    )

    post("/token", Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController, :token)

    post("/revoke", Anticeil.Features.Mcp.Presentation.Controllers.McpOAuthController, :revoke)
  end

  scope "/mcp" do
    pipe_through(:api)

    post("/", Anticeil.Features.Mcp.Presentation.Controllers.McpController, :handle)
    get("/", Anticeil.Features.Mcp.Presentation.Controllers.McpController, :method_not_allowed)

    delete(
      "/",
      Anticeil.Features.Mcp.Presentation.Controllers.McpController,
      :method_not_allowed
    )
  end

  scope "/api/mcp" do
    pipe_through(:api)

    post("/", Anticeil.Features.Mcp.Presentation.Controllers.McpController, :handle)
    get("/", Anticeil.Features.Mcp.Presentation.Controllers.McpController, :method_not_allowed)

    delete(
      "/",
      Anticeil.Features.Mcp.Presentation.Controllers.McpController,
      :method_not_allowed
    )
  end

  scope "/v1/users", AnticeilWeb do
    pipe_through(:api)

    UsersRoutes.routes()
    BadgeRoutes.routes()
    FamilyRoutes.routes()
    get("/me/ai-credits", CommunityAiController, :ai_credits)
    post("/me/ai-credits/consume", CommunityAiController, :consume_credits)
    get("/me/atlas-workspace", CommunityAiController, :get_workspace)
    put("/me/atlas-workspace", CommunityAiController, :put_workspace)
    get("/me/atlas-memories", MemoryController, :index)
    post("/me/atlas-memories", MemoryController, :create)
    post("/me/atlas-memories/:id", MemoryController, :update)
    delete("/me/atlas-memories/:id", MemoryController, :delete)
    get("/me/atlas-schedules", ScheduleController, :index)
    post("/me/atlas-schedules", ScheduleController, :create)
    delete("/me/atlas-schedules/runs/history", ScheduleController, :clear_runs)
    post("/me/atlas-schedules/:id", ScheduleController, :update)
    delete("/me/atlas-schedules/:id", ScheduleController, :delete)
    CommunityAccountRoutes.routes()
    get("/me/api-keys", ApiKeysController, :index)
    post("/me/api-keys", ApiKeysController, :create)
    delete("/me/api-keys/:id", ApiKeysController, :revoke)
    get("/me/stories", StoriesController, :index)
    post("/me/stories", StoriesController, :create)
    post("/me/stories/:id/view", StoriesController, :view)
    post("/me/stories/:id/reactions", StoriesController, :react)
    delete("/me/stories/:id/reactions/:emoji", StoriesController, :unreact)
    get("/me/stories/:id/viewers", StoriesController, :viewers)
    put("/me/stories/:id", StoriesController, :update)
    delete("/me/stories/:id", StoriesController, :delete)
    get("/me/meeting-notes", MeetingNotesController, :index)
    get("/me/meeting-notes/:id", MeetingNotesController, :show)
    get("/me/meeting-notes/:id/comments", MeetingNotesController, :comments)
    post("/me/meeting-notes/:id/comments", MeetingNotesController, :add_comment)
    put("/me/meeting-notes/:id/comments/:commentId", MeetingNotesController, :update_comment)
    delete("/me/meeting-notes/:id/comments/:commentId", MeetingNotesController, :delete_comment)
    get("/me/meeting-notes/:id/shares", MeetingNotesController, :shares)
    post("/me/meeting-notes/:id/share", MeetingNotesController, :share)
    delete("/me/meeting-notes/:id/share/:colonyId", MeetingNotesController, :unshare)
    post("/me/meeting-notes", MeetingNotesController, :upsert)
    delete("/me/meeting-notes/:id", MeetingNotesController, :delete)
  end

  scope "/api/v1/users", AnticeilWeb do
    pipe_through(:api)

    UsersRoutes.routes()
    BadgeRoutes.routes()
    FamilyRoutes.routes()
    get("/me/ai-credits", CommunityAiController, :ai_credits)
    post("/me/ai-credits/consume", CommunityAiController, :consume_credits)
    get("/me/atlas-workspace", CommunityAiController, :get_workspace)
    put("/me/atlas-workspace", CommunityAiController, :put_workspace)
    get("/me/atlas-memories", MemoryController, :index)
    post("/me/atlas-memories", MemoryController, :create)
    post("/me/atlas-memories/:id", MemoryController, :update)
    delete("/me/atlas-memories/:id", MemoryController, :delete)
    get("/me/atlas-schedules", ScheduleController, :index)
    post("/me/atlas-schedules", ScheduleController, :create)
    delete("/me/atlas-schedules/runs/history", ScheduleController, :clear_runs)
    post("/me/atlas-schedules/:id", ScheduleController, :update)
    delete("/me/atlas-schedules/:id", ScheduleController, :delete)
    CommunityAccountRoutes.routes()
    get("/me/api-keys", ApiKeysController, :index)
    post("/me/api-keys", ApiKeysController, :create)
    delete("/me/api-keys/:id", ApiKeysController, :revoke)
    get("/me/stories", StoriesController, :index)
    post("/me/stories", StoriesController, :create)
    post("/me/stories/:id/view", StoriesController, :view)
    post("/me/stories/:id/reactions", StoriesController, :react)
    delete("/me/stories/:id/reactions/:emoji", StoriesController, :unreact)
    get("/me/stories/:id/viewers", StoriesController, :viewers)
    put("/me/stories/:id", StoriesController, :update)
    delete("/me/stories/:id", StoriesController, :delete)
    get("/me/meeting-notes", MeetingNotesController, :index)
    get("/me/meeting-notes/:id", MeetingNotesController, :show)
    get("/me/meeting-notes/:id/comments", MeetingNotesController, :comments)
    post("/me/meeting-notes/:id/comments", MeetingNotesController, :add_comment)
    put("/me/meeting-notes/:id/comments/:commentId", MeetingNotesController, :update_comment)
    delete("/me/meeting-notes/:id/comments/:commentId", MeetingNotesController, :delete_comment)
    get("/me/meeting-notes/:id/shares", MeetingNotesController, :shares)
    post("/me/meeting-notes/:id/share", MeetingNotesController, :share)
    delete("/me/meeting-notes/:id/share/:colonyId", MeetingNotesController, :unshare)
    post("/me/meeting-notes", MeetingNotesController, :upsert)
    delete("/me/meeting-notes/:id", MeetingNotesController, :delete)
  end

  scope "/v1/connectors/github" do
    pipe_through(:api)

    ConnectorsRoutes.github_connector_routes()
  end

  scope "/api/v1/connectors/github" do
    pipe_through(:api)

    ConnectorsRoutes.github_connector_routes()
  end

  scope "/v1/connectors/creator" do
    pipe_through(:api)

    ConnectorsRoutes.creator_connector_routes()

    post(
      "/calendar/events",
      Anticeil.Features.Connectors.Presentation.Controllers.GoogleCalendarController,
      :events
    )
  end

  scope "/v1/connectors/notion" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.NotionController,
      :action
    )
  end

  scope "/v1/connectors/youtube" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.YouTubeController,
      :action
    )
  end

  scope "/v1/connectors/gmail" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.GmailController,
      :action
    )
  end

  scope "/v1/connectors/drive" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.DriveController,
      :action
    )
  end

  scope "/v1/connectors/sheets" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.SheetsController,
      :action
    )
  end

  scope "/v1/connectors/docs" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.DocsController,
      :action
    )
  end

  scope "/v1/connectors/slides" do
    pipe_through(:api)

    post(
      "/action",
      Anticeil.Features.Connectors.Presentation.Controllers.SlidesController,
      :action
    )
  end

  scope "/v1/connectors/mcp" do
    pipe_through(:api)

    get(
      "/servers",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :index
    )

    post(
      "/servers",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :create
    )

    post(
      "/servers/:id/test",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :test
    )

    delete(
      "/servers/:id",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :delete
    )

    post(
      "/servers/:id/call",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :call_tool
    )

    post(
      "/servers/:id/oauth/start",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_start
    )

    post(
      "/servers/:id/oauth/disconnect",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_disconnect
    )

    get(
      "/oauth/callback",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_callback
    )
  end

  scope "/api/v1/connectors/mcp" do
    pipe_through(:api)

    get(
      "/servers",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :index
    )

    post(
      "/servers",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :create
    )

    post(
      "/servers/:id/test",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :test
    )

    delete(
      "/servers/:id",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :delete
    )

    post(
      "/servers/:id/call",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :call_tool
    )

    post(
      "/servers/:id/oauth/start",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_start
    )

    post(
      "/servers/:id/oauth/disconnect",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_disconnect
    )

    get(
      "/oauth/callback",
      Anticeil.Features.Connectors.Presentation.Controllers.McpServersController,
      :oauth_callback
    )
  end

  scope "/api/v1/connectors/creator" do
    pipe_through(:api)

    ConnectorsRoutes.creator_connector_routes()
  end

  scope "/v1/community", AnticeilWeb do
    pipe_through(:api)

    MediaRoutes.routes()
    VoiceRoutes.livekit_token_route()
  end

  scope "/api/v1/community", AnticeilWeb do
    pipe_through(:api)

    MediaRoutes.routes()
    VoiceRoutes.livekit_token_route()
  end

  scope "/v1/colony", AnticeilWeb do
    pipe_through(:api)

    MediaRoutes.routes()
    VoiceRoutes.livekit_token_route()
  end

  scope "/api/v1/colony", AnticeilWeb do
    pipe_through(:api)

    MediaRoutes.routes()
    VoiceRoutes.livekit_token_route()
  end

  scope "/v1/chat" do
    pipe_through(:api)

    TranslationRoutes.chat_routes()
  end

  scope "/api/v1/chat" do
    pipe_through(:api)

    TranslationRoutes.chat_routes()
  end

  scope "/v1/colony" do
    pipe_through(:api)

    TranslationRoutes.auto_translate_routes()
  end

  scope "/api/v1/colony" do
    pipe_through(:api)

    TranslationRoutes.auto_translate_routes()
  end

  scope "/v1/atlas-voice", AnticeilWeb do
    pipe_through(:api)

    VoiceRoutes.atlas_voice_routes()
  end

  scope "/api/v1/atlas-voice", AnticeilWeb do
    pipe_through(:api)

    VoiceRoutes.atlas_voice_routes()
  end

  scope "/v1/billing", AnticeilWeb do
    pipe_through(:api)

    BillingRoutes.routes()
  end

  scope "/api/v1/billing", AnticeilWeb do
    pipe_through(:api)

    BillingRoutes.routes()
  end

  scope "/v1/copilot", AnticeilWeb do
    pipe_through(:api)

    CopilotRoutes.routes()
  end

  scope "/api/v1/copilot", AnticeilWeb do
    pipe_through(:api)

    CopilotRoutes.routes()
  end

  scope "/copilot", AnticeilWeb do
    pipe_through(:api)

    post("/parse-cv", CopilotController, :parse_cv)
  end

  scope "/api/copilot", AnticeilWeb do
    pipe_through(:api)

    post("/parse-cv", CopilotController, :parse_cv)
  end

  scope "/v1/colony/colonies", AnticeilWeb do
    pipe_through(:api)

    get("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_get)
    post("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_post)
    post("/:id/verify-domain", CommunityInvitesController, :verify_domain)
    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/api/v1/colony/colonies", AnticeilWeb do
    pipe_through(:api)

    get("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_get)
    post("/:colonyId/pause-invites", CommunityInvitesController, :pause_invites_post)
    post("/:id/verify-domain", CommunityInvitesController, :verify_domain)
    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/v1/colonies", AnticeilWeb do
    pipe_through(:api)

    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  scope "/api/v1/colonies", AnticeilWeb do
    pipe_through(:api)

    get("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_get)
    put("/:colonyId/members/me/profile", CommunityInvitesController, :member_profile_put)
  end

  ChatApiRoutes.routes()

  scope "/v1/authn", AnticeilWeb do
    pipe_through(:api)

    AuthRoutes.routes()
  end

  scope "/api/v1/authn", AnticeilWeb do
    pipe_through(:api)

    AuthRoutes.routes()
  end

  scope "/v1/authentication", AnticeilWeb do
    pipe_through(:api)

    AuthRoutes.routes()
  end

  scope "/api/v1/authentication", AnticeilWeb do
    pipe_through(:api)

    AuthRoutes.routes()
  end

  scope "/v1", AnticeilWeb do
    pipe_through(:api)

    StudioRoutes.routes()
  end

  scope "/api/v1", AnticeilWeb do
    pipe_through(:api)

    StudioRoutes.routes()
  end

  scope "/v1/users" do
    pipe_through(:api)
    OverlayRoutes.overlay_routes()
  end

  scope "/api/v1/users" do
    pipe_through(:api)
    OverlayRoutes.overlay_routes()
  end

  EngineDispatchRoutes.routes()
end
