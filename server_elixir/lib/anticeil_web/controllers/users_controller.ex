defmodule AnticeilWeb.UsersController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/users/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Users.Presentation.Controllers.UsersController, as: Impl

  def me(conn, params), do: Impl.me(conn, params)
  def bootstrap(conn, params), do: Impl.bootstrap(conn, params)
  def index(conn, params), do: Impl.index(conn, params)
  def username_availability(conn, params), do: Impl.username_availability(conn, params)
  def update_username(conn, params), do: Impl.update_username(conn, params)
  def update_display_name(conn, params), do: Impl.update_display_name(conn, params)
  def update_password(conn, params), do: Impl.update_password(conn, params)
  def update_email(conn, params), do: Impl.update_email(conn, params)
  def disable(conn, params), do: Impl.disable(conn, params)
  def delete_me(conn, params), do: Impl.delete_me(conn, params)
end
