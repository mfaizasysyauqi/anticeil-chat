defmodule Anticeil.Features.Studio.Handlers.Unconfigured do
  @moduledoc "Handler placeholder untuk kind yang belum punya implementasi."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  @impl true
  def run(step, _context), do: {:error, {:handler_not_configured, step["kind"]}}
end
