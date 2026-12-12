defmodule Anticeil.Features.Community.Presentation.Routes.CommunityAccountRoutes do
  @moduledoc "Route pilar account community (standing & authorized apps)."

  defmacro routes do
    quote do
      get("/me/standing", CommunityAccountController, :standing)
      get("/me/authorized-apps", CommunityAccountController, :authorized_apps)
      delete("/me/authorized-apps/:appId", CommunityAccountController, :delete_authorized_app)
    end
  end
end
