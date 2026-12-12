defmodule AnticeilWeb.CommunityFollowsController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityFollowsController, as: Impl

  def announcement_channels(conn, params), do: Impl.announcement_channels(conn, params)
  def list_followed(conn, params), do: Impl.list_followed(conn, params)
  def update_followed(conn, body), do: Impl.update_followed(conn, body)
  def test_followed(conn, params), do: Impl.test_followed(conn, params)
  def delete_followed(conn, params), do: Impl.delete_followed(conn, params)
  def follow_channel(conn, body), do: Impl.follow_channel(conn, body)
end
