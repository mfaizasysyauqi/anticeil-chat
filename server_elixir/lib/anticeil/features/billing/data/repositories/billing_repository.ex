defmodule Anticeil.Features.Billing.Data.Repositories.BillingRepository do
  @behaviour Anticeil.Features.Billing.Domain.Repositories.BillingRepository

  alias Anticeil.Features.Billing.{Dew, Plans, State}

  @impl true
  def get_effective_plan(user_id), do: Plans.get_effective_user_plan(user_id)

  @impl true
  def load_subscription(user_id), do: State.load_user_subscription(user_id)

  @impl true
  def persist_subscription(user_id, subscription) do
    State.persist_user_subscription_state(user_id, %{
      planId: subscription["planId"] || subscription[:planId],
      planName: subscription["planName"] || subscription[:planName],
      status: subscription["status"] || subscription[:status],
      boostSlots: subscription["boostSlots"] || subscription[:boostSlots] || 0,
      billingCycle: subscription["billingCycle"] || subscription[:billingCycle] || "month",
      cancelAtPeriodEnd: subscription["cancelAtPeriodEnd"] == true,
      canceledAt: subscription["canceledAt"] || subscription[:canceledAt],
      renewsAt: subscription["renewsAt"] || subscription[:renewsAt]
    })
  end

  @impl true
  def load_dew_balance(user_id), do: Dew.load_user_dew_balance(user_id)
end
