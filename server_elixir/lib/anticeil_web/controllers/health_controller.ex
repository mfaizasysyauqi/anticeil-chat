defmodule AnticeilWeb.HealthController do
  use AnticeilWeb, :controller

  def show(conn, _params) do
    env = Anticeil.Config.Env

    json(conn, %{
      ok: true,
      mode: "standalone",
      service: "anticeil-chat-api",
      midtransConfigured: Anticeil.Features.Billing.Midtrans.is_configured(),
      livekitConfigured:
        env.livekit_url() != "" and env.livekit_api_key() != "" and env.livekit_api_secret() != "",
      githubConfigured: env.github_client_id() != "" and env.github_client_secret() != ""
    })
  end
end
