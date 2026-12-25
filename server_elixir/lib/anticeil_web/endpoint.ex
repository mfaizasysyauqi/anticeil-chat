defmodule AnticeilWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :anticeil_chat_api

  plug(Plug.RequestId)
  plug(Plug.Telemetry, event_prefix: [:phoenix, :endpoint])

  plug(Anticeil.Core.Plugs.Cors)

  plug(Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    json_decoder: Jason,
    pass: ["text/plain"],
    length: 32_000_000
  )

  plug(Anticeil.Core.Plugs.AuthRateLimit)

  plug(Anticeil.Core.Plugs.AuthTurnstile)

  plug(Anticeil.Core.Plugs.Auth)
  plug(Anticeil.Core.Plugs.ApiKeyScope)

  plug(AnticeilWeb.Router)
end
