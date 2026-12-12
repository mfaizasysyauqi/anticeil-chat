defmodule Anticeil.Features.Community.Presentation.Controllers.CommunityChannelsController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Community.Presentation.Controllers.CommunityChannels.{
    StageActions,
    ThreadActions,
    WebhookActions,
    WorkspaceActions
  }

  def update_thread(conn, params), do: ThreadActions.update_thread(conn, params)
  def delete_thread(conn, params), do: ThreadActions.delete_thread(conn, params)
  def get_stage(conn, params), do: StageActions.get_stage(conn, params)
  def stage_start(conn, params), do: StageActions.stage_start(conn, params)
  def stage_end(conn, params), do: StageActions.stage_end(conn, params)
  def stage_topic(conn, params), do: StageActions.stage_topic(conn, params)
  def stage_hand_raise(conn, params), do: StageActions.stage_hand_raise(conn, params)
  def get_kanban(conn, params), do: WorkspaceActions.get_kanban(conn, params)
  def put_kanban(conn, params), do: WorkspaceActions.put_kanban(conn, params)
  def get_note(conn, params), do: WorkspaceActions.get_note(conn, params)
  def put_note(conn, params), do: WorkspaceActions.put_note(conn, params)
  def update_nickname(conn, params), do: WorkspaceActions.update_nickname(conn, params)
  def prune_members(conn, params), do: WorkspaceActions.prune_members(conn, params)
  def update_webhook(conn, params), do: WebhookActions.update_webhook(conn, params)

  def regenerate_webhook_token(conn, params),
    do: WebhookActions.regenerate_webhook_token(conn, params)
end
