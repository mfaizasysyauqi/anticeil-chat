defmodule Anticeil.Features.Copilot.Presentation.Routes.CopilotRoutes do
  @moduledoc "Route copilot (state, CV, sesi, turn AI, voice, topup)."

  defmacro routes do
    quote do
      get("/state", CopilotController, :state)
      post("/parse-cv", CopilotController, :parse_cv)
      put("/cv", CopilotController, :update_cv)
      post("/sessions/start", CopilotController, :start_session)
      post("/sessions/:id/heartbeat", CopilotController, :heartbeat)
      post("/sessions/:id/end", CopilotController, :end_session)
      post("/warmup/turn", CopilotController, :warmup_turn)
      post("/turn/interviewer", CopilotController, :interviewer_turn)
      post("/turn/applicant", CopilotController, :applicant_turn)
      post("/voices/clone", CopilotController, :clone_voice)
      post("/voices/:id/share", CopilotController, :share_voice)
      delete("/voices/:id", CopilotController, :delete_voice)
      post("/topup/checkout", CopilotController, :topup_checkout)
      post("/topup/verify", CopilotController, :topup_verify)
    end
  end
end
