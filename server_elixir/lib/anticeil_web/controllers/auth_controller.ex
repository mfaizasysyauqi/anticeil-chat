defmodule AnticeilWeb.AuthController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/auth/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Auth.Presentation.Controllers.AuthController, as: Impl

  def federated_login(conn, params), do: Impl.federated_login(conn, params)
  def federated_claim(conn, params), do: Impl.federated_claim(conn, params)
  def sign_in(conn, params), do: Impl.sign_in(conn, params)
  def sign_up(conn, params), do: Impl.sign_up(conn, params)
  def sign_out(conn, params), do: Impl.sign_out(conn, params)
  def session_exchange(conn, params), do: Impl.session_exchange(conn, params)
  def qr_ticket(conn, params), do: Impl.qr_ticket(conn, params)
  def qr_ticket_status(conn, params), do: Impl.qr_ticket_status(conn, params)
  def qr_authorize(conn, params), do: Impl.qr_authorize(conn, params)
  def flow_sso(conn, params), do: Impl.flow_sso(conn, params)
end
