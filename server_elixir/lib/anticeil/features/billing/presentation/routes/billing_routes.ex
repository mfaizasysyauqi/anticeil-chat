defmodule Anticeil.Features.Billing.Presentation.Routes.BillingRoutes do
  @moduledoc "Route billing (langganan, kredit, metode bayar, transaksi, gateway, hadiah)."

  defmacro routes do
    quote do
      get("/subscriptions", BillingController, :get_subscription)
      post("/subscriptions", BillingController, :create_subscription)
      post("/subscriptions/cancel", BillingController, :cancel_subscription)
      post("/subscriptions/resume", BillingController, :resume_subscription)
      post("/subscriptions/reward-choice", BillingController, :reward_choice)
      get("/credits", BillingController, :credits)
      post("/credits/:id/apply", BillingController, :apply_credit)
      get("/payment-methods", BillingController, :payment_methods)
      post("/payment-methods", BillingController, :create_payment_method)
      patch("/payment-methods/:id", BillingController, :update_payment_method)
      delete("/payment-methods/:id", BillingController, :delete_payment_method)
      get("/transactions", BillingController, :transactions)
      post("/dew/daily-claim", BillingController, :claim_daily_dew)
      get("/dew/balance", BillingController, :dew_balance)
      post("/dew/spend", BillingController, :spend_dew)
      post("/transactions/:id/verify", BillingGatewayController, :verify_transaction)
      post("/transactions/:id/cancel", BillingGatewayController, :cancel_transaction)
      post("/midtrans-token", BillingGatewayController, :midtrans_token)
      post("/midtrans-verify", BillingGatewayController, :midtrans_verify)
      post("/midtrans-notification", BillingGatewayController, :midtrans_webhook)
      post("/midtrans-webhook", BillingGatewayController, :midtrans_webhook)
      post("/debug/set-plan", BillingController, :debug_set_plan)
      get("/gifts", GiftsController, :index)
      post("/gifts/redeem", GiftsController, :redeem)
    end
  end
end
