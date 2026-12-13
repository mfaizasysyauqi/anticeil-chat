defmodule Anticeil.Features.Community.Engine.RouteRegistry do
  alias Anticeil.Features.Community.Engine.RouteRegistry.{Matcher, Routes}
  alias Anticeil.Features.Community.Engine.RouteRegistry.Handlers.{CoreA, CoreB, Creator, Direct}

  def routes, do: Routes.routes()

  def handlers do
    CoreA.handlers()
    |> Map.merge(CoreB.handlers())
    |> Map.merge(Direct.handlers())
    |> Map.merge(Creator.handlers())
  end

  def match(method, segments), do: Matcher.match(method, segments)
end
