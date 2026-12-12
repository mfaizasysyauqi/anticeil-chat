defmodule AnticeilWeb.FamilyController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/family/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Family.Presentation.Controllers.FamilyController, as: Impl

  def state(conn, params), do: Impl.state(conn, params)
  def regenerate_invite_code(conn, params), do: Impl.regenerate_invite_code(conn, params)
  def connect(conn, body), do: Impl.connect(conn, body)
  def respond(conn, params), do: Impl.respond(conn, params)
  def update_settings(conn, body), do: Impl.update_settings(conn, body)
  def remove_connection(conn, params), do: Impl.remove_connection(conn, params)
  def activity(conn, params), do: Impl.activity(conn, params)
  def controls(conn, body), do: Impl.controls(conn, body)
  def screen_time_ping(conn, body), do: Impl.screen_time_ping(conn, body)
  def create_report(conn, body), do: Impl.create_report(conn, body)
  def send_digest(conn, params), do: Impl.send_digest(conn, params)
end
