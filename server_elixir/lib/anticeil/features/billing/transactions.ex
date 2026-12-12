defmodule AnticeilChatApi.Features.Billing.Transactions do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Billing.Tables

  def record_billing_transaction(tx) do
    Tables.ensure_billing_tables()
    now_iso = Time.now_iso()

    result =
      Db.query(
        """
        INSERT INTO anticeil_billing_transactions
          (id, user_id, plan_id, description, amount, currency, status, snap_token, payment_type, payment_url, gateway)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
        ON CONFLICT (id) DO UPDATE SET
          snap_token = COALESCE($8, anticeil_billing_transactions.snap_token),
          payment_type = COALESCE($9, anticeil_billing_transactions.payment_type),
          payment_url = COALESCE($10, anticeil_billing_transactions.payment_url),
          gateway = COALESCE($11, anticeil_billing_transactions.gateway),
          updated_at = NOW()
        """,
        [
          tx.id,
          tx.userId,
          tx.planId,
          tx.description,
          round(to_number(tx.amount)),
          tx[:currency] || "IDR",
          tx[:status] || "pending",
          tx[:snapToken] || nil,
          tx[:paymentType] || nil,
          tx[:paymentUrl] || nil,
          tx[:gateway] || nil
        ]
      )

    case result do
      {:ok, _} ->
        :ok

      _ ->
        kv_key = "billing_transactions_#{tx.userId}"
        list = Kv.get(kv_key, [])
        clean = if is_list(list), do: Enum.reject(list, &(&1["id"] == tx.id)), else: []

        Kv.set(kv_key, [
          %{
            "id" => tx.id,
            "userId" => tx.userId,
            "planId" => tx.planId,
            "description" => tx.description,
            "amount" => round(to_number(tx.amount)),
            "currency" => tx[:currency] || "IDR",
            "status" => tx[:status] || "pending",
            "paymentType" => tx[:paymentType] || nil,
            "gateway" => tx[:gateway] || nil,
            "snapToken" => tx[:snapToken] || nil,
            "paymentUrl" => tx[:paymentUrl] || nil,
            "createdAt" => now_iso,
            "updatedAt" => now_iso
          }
          | clean
        ])
    end
  end

  def update_billing_transaction_status(opts) do
    Tables.ensure_billing_tables()
    now_iso = Time.now_iso()

    Db.query(
      """
      UPDATE anticeil_billing_transactions
      SET status = $2,
          payment_type = COALESCE($3, payment_type),
          gateway = COALESCE($4, gateway),
          updated_at = NOW()
      WHERE id = $1
      """,
      [opts.orderId, opts.status, opts[:paymentType] || nil, opts[:gateway] || nil]
    )

    if opts[:targetUserId] do
      kv_key = "billing_transactions_#{opts.targetUserId}"
      list = Kv.get(kv_key, [])

      if is_list(list) and Enum.any?(list, &(&1["id"] == opts.orderId)) do
        Kv.set(
          kv_key,
          Enum.map(list, fn item ->
            if item["id"] == opts.orderId do
              item
              |> Map.put("status", opts.status)
              |> Map.put("paymentType", opts[:paymentType] || item["paymentType"])
              |> Map.put("gateway", opts[:gateway] || item["gateway"])
              |> Map.put("updatedAt", now_iso)
            else
              item
            end
          end)
        )
      end
    end

    :ok
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0
end
