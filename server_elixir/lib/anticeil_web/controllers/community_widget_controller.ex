defmodule AnticeilWeb.CommunityWidgetController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityWidgetController, as: Impl

  def widget_json(conn, params), do: Impl.widget_json(conn, params)
  def activity_feed(conn, params), do: Impl.activity_feed(conn, params)
  def widget_html(conn, params), do: Impl.widget_html(conn, params)
  def build_widget_payload(id), do: Impl.build_widget_payload(id)
end
