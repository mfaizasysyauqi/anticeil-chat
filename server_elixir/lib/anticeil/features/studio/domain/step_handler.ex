defmodule Anticeil.Features.Studio.Domain.StepHandler do
  @moduledoc "Behaviour handler eksekusi satu step studio."

  @callback run(step :: map(), context :: map()) ::
              {:ok, map()} | {:error, term()} | {:wait, term()}
end
