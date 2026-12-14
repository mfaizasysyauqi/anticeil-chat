defmodule AnticeilWeb.MemoryController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/memory/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Memory.Presentation.Controllers.MemoryController, as: Impl

  def index(conn, params), do: Impl.index(conn, params)
  def create(conn, body), do: Impl.create(conn, body)
  def update(conn, params), do: Impl.update(conn, params)
  def delete(conn, params), do: Impl.delete(conn, params)
end
