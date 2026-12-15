defmodule AnticeilWeb.CommunityShopGamesController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityShopGamesController,
    as: Impl

  def update_shop_item(conn, params), do: Impl.update_shop_item(conn, params)
  def games_index(conn, params), do: Impl.games_index(conn, params)
  def create_game(conn, body), do: Impl.create_game(conn, body)
  def update_game(conn, params), do: Impl.update_game(conn, params)
  def delete_game(conn, params), do: Impl.delete_game(conn, params)
  def get_activity(conn, params), do: Impl.get_activity(conn, params)
  def put_activity(conn, body), do: Impl.put_activity(conn, body)
  def touch_activity(conn, body), do: Impl.touch_activity(conn, body)
  def delete_message_request(conn, params), do: Impl.delete_message_request(conn, params)
  def delete_notification(conn, params), do: Impl.delete_notification(conn, params)
  def clear_notifications(conn, params), do: Impl.clear_notifications(conn, params)
end
