defmodule Anticeil.Features.Auth.Presentation.Routes.AuthRoutes do
  @moduledoc "Route autentikasi; dipakai dalam scope prefix authn/authentication."

  defmacro routes do
    quote do
      get("/federated/login", AuthController, :federated_login)
      post("/federated/claim", AuthController, :federated_claim)
      post("/sign-in", AuthController, :sign_in)
      post("/sign-up", AuthController, :sign_up)
      post("/sign-out", AuthController, :sign_out)
      post("/session/exchange", AuthController, :session_exchange)
      post("/qr/ticket", AuthController, :qr_ticket)
      get("/qr/ticket/:ticketId", AuthController, :qr_ticket_status)
      post("/qr/authorize", AuthController, :qr_authorize)
      post("/flow-sso", AuthController, :flow_sso)
    end
  end
end
