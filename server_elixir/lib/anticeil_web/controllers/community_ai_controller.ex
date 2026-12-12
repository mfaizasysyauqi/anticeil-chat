defmodule AnticeilWeb.CommunityAiController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityAiController, as: Impl

  def ai_credits(conn, params), do: Impl.ai_credits(conn, params)
  def consume_credits(conn, body), do: Impl.consume_credits(conn, body)
  def atlas_chat(conn, body), do: Impl.atlas_chat(conn, body)
  def get_workspace(conn, params), do: Impl.get_workspace(conn, params)
  def put_workspace(conn, body), do: Impl.put_workspace(conn, body)
end
