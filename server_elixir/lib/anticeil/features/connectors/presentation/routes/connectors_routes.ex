defmodule Anticeil.Features.Connectors.Presentation.Routes.ConnectorsRoutes do
  @moduledoc "Route fitur connectors GitHub; dipakai dalam scope prefix yang diinginkan."

  defmacro github_connector_routes do
    quote do
      get(
        "/status",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :status
      )

      post(
        "/authorize-init",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :authorize_init
      )

      get(
        "/authorize",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :authorize
      )

      get(
        "/callback",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :callback
      )

      delete(
        "/",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :disconnect
      )

      post(
        "/mcp",
        Anticeil.Features.Connectors.Presentation.Controllers.ConnectorsController,
        :mcp
      )
    end
  end

  defmacro creator_connector_routes do
    quote do
      get(
        "/:provider/status",
        Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController,
        :status
      )

      post(
        "/:provider/authorize-init",
        Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController,
        :authorize_init
      )

      get(
        "/:provider/authorize",
        Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController,
        :authorize
      )

      get(
        "/:provider/callback",
        Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController,
        :callback
      )

      delete(
        "/:provider",
        Anticeil.Features.Connectors.Presentation.Controllers.CreatorConnectorsController,
        :disconnect
      )
    end
  end
end
