defmodule Anticeil.Features.Media.Presentation.Routes.MediaRoutes do
  @moduledoc "Route media (retention status, upload, serve)."

  defmacro routes do
    quote do
      get("/media/retention-status", MediaController, :retention_status)
      post("/upload", MediaController, :upload)
      get("/media/:s3Key", MediaController, :media)
    end
  end
end
