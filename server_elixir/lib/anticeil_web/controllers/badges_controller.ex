defmodule AnticeilWeb.BadgesController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/badges/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Badges.Presentation.Controllers.BadgesController, as: Impl

  def me(conn, params), do: Impl.me(conn, params)
  def for_user(conn, params), do: Impl.for_user(conn, params)
  def update_preferences(conn, body), do: Impl.update_preferences(conn, body)
  def mark_seen(conn, body), do: Impl.mark_seen(conn, body)
  def telemetry(conn, body), do: Impl.telemetry(conn, body)
end
