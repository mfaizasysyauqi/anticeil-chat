defmodule AnticeilWeb.CommunityCommandsController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityCommandsController, as: Impl

  def slash_command(conn, body), do: Impl.slash_command(conn, body)
  def soundboard(conn, params), do: Impl.soundboard(conn, params)
end
