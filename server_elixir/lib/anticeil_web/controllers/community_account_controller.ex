defmodule AnticeilWeb.CommunityAccountController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityAccountController, as: Impl

  def standing(conn, params), do: Impl.standing(conn, params)
  def authorized_apps(conn, params), do: Impl.authorized_apps(conn, params)
  def delete_authorized_app(conn, params), do: Impl.delete_authorized_app(conn, params)
end
