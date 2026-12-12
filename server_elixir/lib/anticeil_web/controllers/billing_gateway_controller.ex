defmodule AnticeilWeb.BillingGatewayController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Billing.Presentation.GatewayActions.{
    MayarActions,
    MidtransActions,
    TransactionActions
  }

  def mayar_checkout(conn, body), do: MayarActions.mayar_checkout(conn, body)
  def mayar_verify(conn, body), do: MayarActions.mayar_verify(conn, body)
  def mayar_webhook(conn, payload), do: MayarActions.mayar_webhook(conn, payload)
  def midtrans_token(conn, body), do: MidtransActions.midtrans_token(conn, body)
  def midtrans_verify(conn, body), do: MidtransActions.midtrans_verify(conn, body)
  def midtrans_webhook(conn, body), do: MidtransActions.midtrans_webhook(conn, body)
  def verify_transaction(conn, params), do: TransactionActions.verify_transaction(conn, params)
  def cancel_transaction(conn, params), do: TransactionActions.cancel_transaction(conn, params)
end
