defmodule Anticeil.Features.Billing.Presentation.Controllers.BillingController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Billing.Presentation.Actions.{
    Credit,
    DewClaim,
    DewSpend,
    PaymentMethod,
    Subscription,
    Transaction
  }

  def get_subscription(conn, params), do: Subscription.get_subscription(conn, params)
  def create_subscription(conn, body), do: Subscription.create_subscription(conn, body)
  def cancel_subscription(conn, body), do: Subscription.cancel_subscription(conn, body)
  def resume_subscription(conn, body), do: Subscription.resume_subscription(conn, body)
  def reward_choice(conn, body), do: Subscription.reward_choice(conn, body)
  def debug_set_plan(conn, body), do: Subscription.debug_set_plan(conn, body)

  def credits(conn, params), do: Credit.credits(conn, params)
  def apply_credit(conn, params), do: Credit.apply_credit(conn, params)

  def payment_methods(conn, params), do: PaymentMethod.payment_methods(conn, params)
  def create_payment_method(conn, body), do: PaymentMethod.create_payment_method(conn, body)
  def update_payment_method(conn, params), do: PaymentMethod.update_payment_method(conn, params)
  def delete_payment_method(conn, params), do: PaymentMethod.delete_payment_method(conn, params)

  def transactions(conn, params), do: Transaction.transactions(conn, params)

  def claim_daily_dew(conn, params), do: DewClaim.claim_daily_dew(conn, params)
  def dew_balance(conn, params), do: DewSpend.dew_balance(conn, params)
  def spend_dew(conn, params), do: DewSpend.spend_dew(conn, params)
end
