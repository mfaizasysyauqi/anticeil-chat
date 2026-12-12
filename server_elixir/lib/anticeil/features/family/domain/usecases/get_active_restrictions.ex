defmodule Anticeil.Features.Family.Domain.UseCases.GetActiveRestrictions do
  alias Anticeil.Features.Family.Domain.UseCases.Support

  @spec execute(String.t()) :: {:ok, map()} | {:error, term()}
  def execute(user_id) when is_binary(user_id) do
    Support.call(fn -> Support.repo().get_active_restrictions(user_id) end)
  end
end
