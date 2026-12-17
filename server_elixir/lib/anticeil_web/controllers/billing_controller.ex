defmodule AnticeilWeb.BillingController do
  @moduledoc "Adapter kompatibilitas route; implementasi ada di features/billing/presentation/controllers."

  use AnticeilWeb, :controller

  alias Anticeil.Features.Billing.Presentation.Controllers.BillingController, as: Impl

  def get_subscription(conn, params), do: Impl.get_subscription(conn, params)
  def create_subscription(conn, body), do: Impl.create_subscription(conn, body)
  def cancel_subscription(conn, body), do: Impl.cancel_subscription(conn, body)
  def resume_subscription(conn, body), do: Impl.resume_subscription(conn, body)
  def reward_choice(conn, body), do: Impl.reward_choice(conn, body)
  def credits(conn, params), do: Impl.credits(conn, params)
  def apply_credit(conn, params), do: Impl.apply_credit(conn, params)
  def payment_methods(conn, params), do: Impl.payment_methods(conn, params)
  def create_payment_method(conn, body), do: Impl.create_payment_method(conn, body)
  def update_payment_method(conn, params), do: Impl.update_payment_method(conn, params)
  def delete_payment_method(conn, params), do: Impl.delete_payment_method(conn, params)
  def transactions(conn, params), do: Impl.transactions(conn, params)
  def claim_daily_dew(conn, params), do: Impl.claim_daily_dew(conn, params)
  def spend_dew(conn, params), do: Impl.spend_dew(conn, params)
  def dew_balance(conn, params), do: Impl.dew_balance(conn, params)
  def debug_set_plan(conn, params), do: Impl.debug_set_plan(conn, params)
end
