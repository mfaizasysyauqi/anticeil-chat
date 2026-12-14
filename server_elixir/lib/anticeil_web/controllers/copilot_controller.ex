defmodule AnticeilWeb.CopilotController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/copilot/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Copilot.Presentation.Controllers.CopilotController, as: Impl

  def state(conn, params), do: Impl.state(conn, params)
  def parse_cv(conn, body), do: Impl.parse_cv(conn, body)
  def update_cv(conn, body), do: Impl.update_cv(conn, body)
  def start_session(conn, body), do: Impl.start_session(conn, body)
  def heartbeat(conn, body), do: Impl.heartbeat(conn, body)
  def end_session(conn, params), do: Impl.end_session(conn, params)
  def warmup_turn(conn, body), do: Impl.warmup_turn(conn, body)
  def interviewer_turn(conn, body), do: Impl.interviewer_turn(conn, body)
  def applicant_turn(conn, body), do: Impl.applicant_turn(conn, body)
  def clone_voice(conn, body), do: Impl.clone_voice(conn, body)
  def share_voice(conn, params), do: Impl.share_voice(conn, params)
  def delete_voice(conn, params), do: Impl.delete_voice(conn, params)
  def topup_checkout(conn, body), do: Impl.topup_checkout(conn, body)
  def topup_verify(conn, body), do: Impl.topup_verify(conn, body)
end
