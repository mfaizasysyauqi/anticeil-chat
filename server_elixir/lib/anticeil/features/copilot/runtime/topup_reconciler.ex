defmodule Anticeil.Features.Copilot.Runtime.TopupReconciler do
  use GenServer

  alias Anticeil.Core.Db
  alias Anticeil.Features.Billing.Gateway
  alias Anticeil.Features.Copilot.Data.TopupSettlement

  @interval 5 * 60 * 1000
  @boot_delay 30_000
  @max_checks_per_sweep 10
  @max_age_hours 24

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  @impl true
  def init(_opts) do
    Process.send_after(self(), :sweep, @boot_delay)
    {:ok, %{}}
  end

  @impl true
  def handle_info(:sweep, state) do
    try do
      reconcile_pending_topups()
    rescue
      _ -> :ok
    end

    Process.send_after(self(), :sweep, @interval)
    {:noreply, state}
  end

  def reconcile_pending_topups do
    if Gateway.get_midtrans_config().serverKey != "" do
      pending_order_ids()
      |> Enum.take(@max_checks_per_sweep)
      |> Enum.each(&reconcile_order/1)

      reconcile_pending_billing_orders()
    end

    :ok
  end

  defp reconcile_pending_billing_orders do
    pending_billing_order_ids()
    |> Enum.take(@max_checks_per_sweep)
    |> Enum.each(&reconcile_billing_order/1)
  end

  defp pending_billing_order_ids do
    sql = """
    SELECT id
    FROM anticeil_billing_transactions
    WHERE status = 'pending'
      AND snap_token IS NOT NULL
      AND created_at > NOW() - INTERVAL '#{@max_age_hours} hours'
    ORDER BY created_at DESC
    LIMIT 50
    """

    case Db.query(sql) do
      {:ok, rows} -> Enum.map(rows, & &1["id"])
      _ -> []
    end
  end

  defp reconcile_billing_order(order_id) do
    Anticeil.Features.Billing.Presentation.GatewayActions.MidtransActions.settle_order(order_id)
  rescue
    _ -> :ok
  end

  defp pending_order_ids do
    sql = """
    SELECT o.key
    FROM anticeil_key_value o
    WHERE o.key LIKE 'copilot_topup_order_%'
      AND o.updated_at > NOW() - INTERVAL '#{@max_age_hours} hours'
      AND NOT EXISTS (
        SELECT 1 FROM anticeil_key_value c
        WHERE c.key = 'copilot_topup_credited_' || replace(o.key, 'copilot_topup_order_', '')
      )
    ORDER BY o.updated_at DESC
    LIMIT 50
    """

    case Db.query(sql) do
      {:ok, rows} ->
        Enum.map(rows, fn %{"key" => key} ->
          String.replace_prefix(key, "copilot_topup_order_", "")
        end)

      _ ->
        []
    end
  end

  defp reconcile_order(order_id) do
    payment = TopupSettlement.check_payment(order_id)

    if payment.configured and payment.isPaid do
      TopupSettlement.settle(order_id, payment[:grossAmount])
    else
      :ok
    end
  rescue
    _ -> :ok
  end
end
