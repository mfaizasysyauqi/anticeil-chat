defmodule Anticeil.Features.Community.Engine.RouteRegistry.Handlers.Direct do
  alias Anticeil.Features.Community.Engine, as: E
  alias Anticeil.Features.Connectors.Data.Engine.{ConnectorCreate, Connectors}

  def handlers do
    %{
      get_my_webhooks: fn ctx ->
        Anticeil.Features.Community.Webhooks.list_my_webhooks(ctx.user_id)
      end,
      mutual_colonies: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.get_mutual_colonies(
          ctx.user_id,
          ctx.params["targetUserId"],
          ctx.user_id
        )
      end,
      get_pinned_friends: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.get_pinned_friends(ctx.user_id)
      end,
      toggle_pin_friend: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.toggle_pin_friend(
          ctx.user_id,
          ctx.params["friendId"]
        )
      end,
      get_chat_prefs: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.get_chat_prefs(ctx.user_id)
      end,
      update_chat_prefs_action: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.update_chat_prefs_action(
          ctx.user_id,
          ctx.body
        )
      end,
      create_chat_list: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.create_chat_list(
          ctx.user_id,
          ctx.body
        )
      end,
      update_chat_list: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.update_chat_list(
          ctx.user_id,
          ctx.params["listId"],
          ctx.body
        )
      end,
      delete_chat_list: fn ctx ->
        Anticeil.Features.Community.Engine.SocialPrefs.delete_chat_list(
          ctx.user_id,
          ctx.params["listId"]
        )
      end,
      get_connectors: fn ctx -> Connectors.get_connectors(ctx.user_id) end,
      create_connector: fn ctx -> ConnectorCreate.create_connector(ctx.user_id, ctx.body) end,
      update_connector: fn ctx ->
        Connectors.update_connector(ctx.user_id, ctx.params["id"], ctx.body)
      end,
      delete_connector: fn ctx -> Connectors.delete_connector(ctx.user_id, ctx.params["id"]) end,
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
              Anticeil.Features.Auth.Service.run_enterprise_domain_capture(
                ctx.user_id,
                email
              )
          }
        end
      end,
      ant_apps_catalog: fn _ctx ->
        Anticeil.Features.AntApps.Presentation.AntApps.get_catalog()
      end,
      ant_apps_catalog_by_id: fn ctx ->
        Anticeil.Features.AntApps.Presentation.AntApps.get_catalog_by_id(ctx.params["id"])
      end,
      og_page: fn ctx ->
        proto =
          (ctx.headers["x-forwarded-proto-incoming"] || ctx.headers["x-forwarded-proto"] || "http")
          |> to_string()
          |> String.split(",")
          |> List.first()
          |> String.trim()

        host = to_string(ctx.headers["x-original-host"] || ctx.headers["host"] || "localhost")
        origin = "#{proto}://#{host}"
        app_id = ctx.query["app"] || ctx.query["activity"] || ""
        path_and_query = to_string(ctx.headers["x-original-uri"] || "/")

        {:html,
         Anticeil.Features.AntApps.Presentation.AntApps.render_og_page(
           origin,
           path_and_query,
           app_id
         )}
      end,
      ant_apps_create: fn ctx ->
        Anticeil.Features.AntApps.Presentation.AntApps.create_catalog_item(ctx.user_id, ctx.body)
      end,
      ant_apps_update: fn ctx ->
        Anticeil.Features.AntApps.Presentation.AntApps.update_catalog_item(
          ctx.user_id,
          ctx.params["id"],
          ctx.body
        )
      end,
      ant_apps_delete: fn ctx ->
        Anticeil.Features.AntApps.Presentation.AntApps.delete_catalog_item(
          ctx.user_id,
          ctx.params["id"]
        )
      end,
      sessions_list: fn ctx -> E.Sessions.get_user_sessions(ctx.user_id, ctx.headers) end,
      sessions_delete: fn ctx -> E.Sessions.delete_session(ctx.user_id, ctx.params["id"]) end,
      sessions_revoke_others: fn ctx -> E.Sessions.revoke_other_sessions(ctx.user_id) end,
      twofa_status: fn ctx -> Anticeil.Features.Users.TwoFactor.get_status(ctx.user_id) end,
      twofa_setup: fn ctx ->
        Anticeil.Features.Users.TwoFactor.setup(ctx.user_id, ctx.body["email"])
      end,
      twofa_enable: fn ctx ->
        Anticeil.Features.Users.TwoFactor.enable(ctx.user_id, ctx.body["code"])
      end,
      twofa_disable: fn ctx -> Anticeil.Features.Users.TwoFactor.disable(ctx.user_id, ctx.body) end,
      twofa_backup_codes: fn ctx ->
        Anticeil.Features.Users.TwoFactor.get_backup_codes(ctx.user_id)
      end,
      twofa_regenerate: fn ctx ->
        Anticeil.Features.Users.TwoFactor.regenerate_backup_codes(ctx.user_id, ctx.body)
      end
    }
  end
end
