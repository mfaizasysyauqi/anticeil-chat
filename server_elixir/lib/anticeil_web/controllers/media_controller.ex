defmodule AnticeilWeb.MediaController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/media/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Media.Presentation.Controllers.MediaController, as: Impl

  def retention_status(conn, params), do: Impl.retention_status(conn, params)
  def upload(conn, body), do: Impl.upload(conn, body)
  def media(conn, params), do: Impl.media(conn, params)
end
