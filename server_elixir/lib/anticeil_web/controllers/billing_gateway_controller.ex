defmodule AnticeilWeb.BillingGatewayController do
  use AnticeilWeb, :controller

  alias Anticeil.Features.Billing.Presentation.GatewayActions.{
    MidtransActions,
    TransactionActions
  }

  def midtrans_token(conn, body), do: MidtransActions.midtrans_token(conn, body)
  def midtrans_verify(conn, body), do: MidtransActions.midtrans_verify(conn, body)
  def midtrans_webhook(conn, body), do: MidtransActions.midtrans_webhook(conn, body)
  def verify_transaction(conn, params), do: TransactionActions.verify_transaction(conn, params)
  def cancel_transaction(conn, params), do: TransactionActions.cancel_transaction(conn, params)
end
