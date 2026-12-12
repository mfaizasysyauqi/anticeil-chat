defmodule Anticeil.Features.Copilot.Domain.UseCases.GetCopilotWallet do
  alias Anticeil.Features.Copilot.Domain.Entities.CopilotWallet

  @spec execute(String.t()) :: {:ok, CopilotWallet.t()} | {:error, :user_required | term()}
  def execute(user_id) when is_binary(user_id) do
    with :ok <- validate(user_id),
         {:ok, wallet} <- call(fn -> repo().get_wallet(user_id) end) do
      {:ok, CopilotWallet.new(wallet)}
    end
  end

  defp validate(""), do: {:error, :user_required}
  defp validate(_user_id), do: :ok

  defp call(fun) do
    {:ok, fun.()}
  rescue
    error -> {:error, error}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :copilot_repository,
      Anticeil.Features.Copilot.Data.Repositories.CopilotRepository
    )
  end
end
