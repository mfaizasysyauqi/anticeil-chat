defmodule Anticeil.Features.Studio.Presentation.Routes.StudioRoutes do
  @moduledoc "Route HTTP Anticeil Studio."

  defmacro routes do
    quote do
      post("/studio/templates", StudioController, :create_template)
      post("/studio/templates/builtin", StudioController, :create_builtin_template)
      post("/studio/uploads", StudioController, :upload)
      get("/storage/summary", StudioController, :storage_summary)
      get("/studio/templates", StudioController, :list_templates)
      get("/studio/templates/:templateId", StudioController, :get_template)
      post("/studio/templates/:templateId/runs", StudioController, :create_run)
      get("/studio/runs/:runId", StudioController, :get_run)
      get("/studio/runs", StudioController, :list_runs)
      get("/studio/runs/:runId/steps/:stepId/artifact", StudioController, :download_artifact)
      post("/studio/runs/:runId/steps/:stepId/approve", StudioController, :approve_step)
      post("/studio/runs/:runId/steps/:stepId/result", StudioController, :approve_step)
      post("/studio/runs/:runId/steps/:stepId/retry", StudioController, :retry_step)
      post("/studio/runs/:runId/steps/:stepId/rerun", StudioController, :rerun_step)
      post("/studio/runs/:runId/cancel", StudioController, :cancel_run)
      delete("/studio/templates/:templateId", StudioController, :delete_template)
      delete("/studio/runs/:runId", StudioController, :delete_run)
      post("/studio/storage/cleanup", StudioController, :cleanup_storage)
      delete("/studio/runs/:runId/steps/:stepId/clips/:index", StudioController, :delete_clip)
    end
  end
end
