defmodule Anticeil.Features.Billing.Domain.Repositories.BillingRepository do
  @moduledoc "Kontrak akses data untuk langganan dan saldo Dew."

  @callback get_effective_plan(user_id :: String.t()) :: String.t()

  @callback load_subscription(user_id :: String.t()) :: map()

  @callback persist_subscription(user_id :: String.t(), subscription :: map()) :: :ok

  @callback load_dew_balance(user_id :: String.t()) :: map()
end
