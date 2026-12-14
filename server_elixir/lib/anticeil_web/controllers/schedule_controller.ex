defmodule AnticeilWeb.ScheduleController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/scheduling/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Scheduling.Presentation.Controllers.ScheduleController, as: Impl

  def index(conn, params), do: Impl.index(conn, params)
  def create(conn, body), do: Impl.create(conn, body)
  def update(conn, params), do: Impl.update(conn, params)
  def delete(conn, params), do: Impl.delete(conn, params)
  def clear_runs(conn, params), do: Impl.clear_runs(conn, params)
end
