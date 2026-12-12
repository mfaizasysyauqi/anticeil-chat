defmodule AnticeilWeb.CommunityChannelsController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/community/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityChannelsController, as: Impl

  def update_thread(conn, params), do: Impl.update_thread(conn, params)
  def delete_thread(conn, params), do: Impl.delete_thread(conn, params)
  def get_stage(conn, params), do: Impl.get_stage(conn, params)
  def stage_start(conn, params), do: Impl.stage_start(conn, params)
  def stage_end(conn, params), do: Impl.stage_end(conn, params)
  def stage_topic(conn, params), do: Impl.stage_topic(conn, params)
  def stage_hand_raise(conn, params), do: Impl.stage_hand_raise(conn, params)
  def get_kanban(conn, params), do: Impl.get_kanban(conn, params)
  def put_kanban(conn, params), do: Impl.put_kanban(conn, params)
  def get_note(conn, params), do: Impl.get_note(conn, params)
  def put_note(conn, params), do: Impl.put_note(conn, params)
  def update_nickname(conn, params), do: Impl.update_nickname(conn, params)
  def prune_members(conn, params), do: Impl.prune_members(conn, params)
  def update_webhook(conn, params), do: Impl.update_webhook(conn, params)
  def regenerate_webhook_token(conn, params), do: Impl.regenerate_webhook_token(conn, params)
end
