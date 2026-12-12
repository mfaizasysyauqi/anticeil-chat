defmodule Anticeil.Features.Family.Presentation.Routes.FamilyRoutes do
  @moduledoc "Route Family Center; dipakai dalam scope prefix pengguna."

  defmacro routes do
    quote do
      get("/me/family", FamilyController, :state)
      post("/me/family/invite-code/regenerate", FamilyController, :regenerate_invite_code)
      post("/me/family/connect", FamilyController, :connect)
      post("/me/family/requests/:linkId/respond", FamilyController, :respond)
      put("/me/family/settings", FamilyController, :update_settings)
      delete("/me/family/connections/:connectionId", FamilyController, :remove_connection)
      get("/me/family/activity/:memberId", FamilyController, :activity)
      put("/me/family/controls/:teenId", FamilyController, :controls)
      post("/me/family/screen-time/ping", FamilyController, :screen_time_ping)
      post("/me/family/reports", FamilyController, :create_report)
      post("/me/family/digest/send", FamilyController, :send_digest)
    end
  end
end
