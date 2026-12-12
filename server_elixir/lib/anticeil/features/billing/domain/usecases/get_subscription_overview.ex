defmodule Anticeil.Features.Billing.Domain.UseCases.GetSubscriptionOverview do
  alias Anticeil.Features.Billing.Domain.Entities.Subscription

  @spec execute(String.t()) ::
          {:ok, %{plan: String.t(), subscription: Subscription.t(), dewBalance: map()}}
          | {:error, term()}
  def execute(user_id) when is_binary(user_id) do
    with {:ok, plan} <- call(fn -> repo().get_effective_plan(user_id) end),
         {:ok, subscription} <- call(fn -> repo().load_subscription(user_id) end),
         {:ok, dew_balance} <- call(fn -> repo().load_dew_balance(user_id) end) do
      {:ok, %{plan: plan, subscription: Subscription.new(subscription), dewBalance: dew_balance}}
    end
  end

  defp call(fun) do
    {:ok, fun.()}
  rescue
    error -> {:error, error}
  end

  defp repo do
    Application.get_env(
      :anticeil_chat_api,
      :billing_repository,
      Anticeil.Features.Billing.Data.Repositories.BillingRepository
    )
  end
end
