defmodule AnticeilWeb.CommunityGiftController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityGiftController, as: Impl

  def send_shop_gift(conn, body), do: Impl.send_shop_gift(conn, body)
  def enterprise_inquiry(conn, body), do: Impl.enterprise_inquiry(conn, body)
end
