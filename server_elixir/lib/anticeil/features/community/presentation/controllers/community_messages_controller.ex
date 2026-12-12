defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityMessagesController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityMessages.{
    EditActions,
    PollActions,
    ReportActions
  }

  def poll_vote(conn, params), do: PollActions.poll_vote(conn, params)
  def edit_message(conn, params), do: EditActions.edit_message(conn, params)
  def report(conn, params), do: ReportActions.report(conn, params)
  def list_reports(conn, params), do: ReportActions.list_reports(conn, params)
  def resolve_report(conn, params), do: ReportActions.resolve_report(conn, params)
end
