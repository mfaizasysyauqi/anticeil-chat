defmodule AnticeilWeb.CommunityInvitesController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityInvitesController, as: Impl

  def pause_invites_get(conn, params), do: Impl.pause_invites_get(conn, params)
  def pause_invites_post(conn, body), do: Impl.pause_invites_post(conn, body)
  def verify_domain(conn, body), do: Impl.verify_domain(conn, body)
  def member_profile_get(conn, params), do: Impl.member_profile_get(conn, params)
  def member_profile_put(conn, body), do: Impl.member_profile_put(conn, body)
end
