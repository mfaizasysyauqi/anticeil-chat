defmodule AnticeilWeb.StudioController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/studio/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Studio.Presentation.Controllers.StudioController, as: Impl

  def create_template(conn, params), do: Impl.create_template(conn, params)
  def create_builtin_template(conn, params), do: Impl.create_builtin_template(conn, params)
  def upload(conn, params), do: Impl.upload(conn, params)
  def storage_summary(conn, params), do: Impl.storage_summary(conn, params)
  def list_templates(conn, params), do: Impl.list_templates(conn, params)
  def get_template(conn, params), do: Impl.get_template(conn, params)
  def create_run(conn, params), do: Impl.create_run(conn, params)
  def get_run(conn, params), do: Impl.get_run(conn, params)
  def list_runs(conn, params), do: Impl.list_runs(conn, params)
  def approve_step(conn, params), do: Impl.approve_step(conn, params)
  def retry_step(conn, params), do: Impl.retry_step(conn, params)
  def rerun_step(conn, params), do: Impl.rerun_step(conn, params)
  def cancel_run(conn, params), do: Impl.cancel_run(conn, params)
  def delete_template(conn, params), do: Impl.delete_template(conn, params)
  def delete_run(conn, params), do: Impl.delete_run(conn, params)
  def cleanup_storage(conn, params), do: Impl.cleanup_storage(conn, params)
  def delete_clip(conn, params), do: Impl.delete_clip(conn, params)
  def download_artifact(conn, params), do: Impl.download_artifact(conn, params)
end
