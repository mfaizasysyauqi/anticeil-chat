defmodule Anticeil.Features.Family.Domain.UseCases.InitiateFamilyConnection do
  alias Anticeil.Features.Family.Domain.UseCases.Support

  @spec execute(String.t(), String.t(), String.t()) :: {:ok, map()} | {:error, term()}
  def execute(initiator_id, partner_id, role)
      when is_binary(initiator_id) and is_binary(partner_id) do
    with :ok <- validate(initiator_id, partner_id, role),
         {:ok, result} <-
           Support.call(fn ->
             Support.repo().initiate_connection(initiator_id, partner_id, role)
           end) do
      case result do
        %{ok: true} -> {:ok, result}
        %{ok: false} = error -> {:error, error}
        other -> {:ok, other}
      end
    end
  end

  defp validate(initiator_id, partner_id, role) do
    cond do
      initiator_id == partner_id -> {:error, :cannot_connect_self}
      role not in ["teen", "guardian"] -> {:error, :invalid_role}
      true -> :ok
    end
  end
end
