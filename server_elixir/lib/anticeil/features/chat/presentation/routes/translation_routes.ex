defmodule Anticeil.Features.Chat.Presentation.Routes.TranslationRoutes do
  @moduledoc "Route fitur terjemahan chat untuk prefix /v1 dan /api/v1."

  defmacro chat_routes do
    quote do
      get(
        "/translate/status",
        Anticeil.Features.Chat.Presentation.Controllers.TranslationController,
        :status
      )

      post(
        "/translate",
        Anticeil.Features.Chat.Presentation.Controllers.TranslationController,
        :translate
      )
    end
  end

  defmacro auto_translate_routes do
    quote do
      post(
        "/colonies/:colonyId/channels/:channelId/auto-translate",
        Anticeil.Features.Chat.Presentation.Controllers.TranslationController,
        :toggle_auto_translate
      )
    end
  end
end
