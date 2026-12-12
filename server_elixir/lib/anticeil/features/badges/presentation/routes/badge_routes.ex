defmodule Anticeil.Features.Badges.Presentation.Routes.BadgeRoutes do
  @moduledoc "Route fitur badges; dipakai dalam scope prefix pengguna."

  defmacro routes do
    quote do
      get("/me/badges", BadgesController, :me)
      get("/:userId/badges", BadgesController, :for_user)
      put("/me/badges/preferences", BadgesController, :update_preferences)
      post("/me/badges/seen", BadgesController, :mark_seen)
      post("/me/badges/telemetry", BadgesController, :telemetry)
    end
  end
end
