defmodule AnticeilWeb.CommunityMessagesController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityMessagesController, as: Impl

  def poll_vote(conn, params), do: Impl.poll_vote(conn, params)
  def edit_message(conn, params), do: Impl.edit_message(conn, params)
  def report(conn, params), do: Impl.report(conn, params)
  def list_reports(conn, params), do: Impl.list_reports(conn, params)
  def resolve_report(conn, params), do: Impl.resolve_report(conn, params)
end
