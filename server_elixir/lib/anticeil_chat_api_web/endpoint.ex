defmodule AnticeilChatApiWeb.Endpoint do
  use Phoenix.Endpoint, otp_app: :anticeil_chat_api

  plug(Plug.RequestId)
  plug(Plug.Telemetry, event_prefix: [:phoenix, :endpoint])

  plug(AnticeilChatApiWeb.Plugs.Cors)

  plug(Plug.Parsers,
    parsers: [:urlencoded, :multipart, :json],
    json_decoder: Jason,
    pass: ["text/plain"],
    length: 150_000_000
  )

  plug(AnticeilChatApiWeb.Plugs.Auth)

  plug(AnticeilChatApiWeb.Router)
end
