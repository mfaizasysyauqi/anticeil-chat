defmodule Anticeil.Features.Studio.Handlers.Approval do
  @moduledoc "Step approval menunggu keputusan user sebelum lanjut."
  @behaviour Anticeil.Features.Studio.Domain.StepHandler

  @impl true
  def run(_step, _context), do: {:wait, :approval_required}
end
