defmodule AnticeilChatApiWeb.HealthController do
  use AnticeilChatApiWeb, :controller

  def show(conn, _params) do
    env = AnticeilChatApi.Config.Env

    json(conn, %{
      ok: true,
      mode: "standalone",
      service: "anticeil-chat-api",
      mayarConfigured: String.length(env.mayar_api_key()) > 0,
      livekitConfigured:
        env.livekit_url() != "" and env.livekit_api_key() != "" and env.livekit_api_secret() != "",
      githubConfigured: env.github_client_id() != "" and env.github_client_secret() != ""
    })
  end
end
