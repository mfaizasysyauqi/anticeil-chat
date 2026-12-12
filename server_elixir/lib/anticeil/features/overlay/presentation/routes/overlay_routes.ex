defmodule Anticeil.Features.Overlay.Presentation.Routes.OverlayRoutes do
  @moduledoc """
  Definisi route fitur overlay. Dipakai dari router utama di dalam scope
  prefix yang diinginkan (`/v1/users` dan `/api/v1/users`).
  """

  defmacro overlay_routes do
    quote do
      get(
        "/me/overlay/reports",
        Anticeil.Features.Overlay.Presentation.Controllers.OverlayController,
        :index
      )

      post(
        "/me/overlay/reports",
        Anticeil.Features.Overlay.Presentation.Controllers.OverlayController,
        :create
      )
    end
  end
end
