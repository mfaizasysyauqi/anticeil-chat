defmodule Anticeil.Features.Billing.Presentation.GatewayActions.TransactionActions do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers


  def verify_transaction(conn, %{"id" => id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        tx =
          Enum.find(
            Anticeil.Features.Billing.State.load_user_transactions(user_id),
            &(&1.id == id)
          )

        cond do
          is_nil(tx) ->
            conn
            |> put_status(404)
            |> json(%{success: false, message: "Transaksi tidak ditemukan."})

          tx.status == "settlement" ->
            json(conn, %{
              success: true,
              status: "settlement",
              message: "Transaksi ini sudah lunas & terverifikasi."
            })

          true ->
            flags =
              Anticeil.Features.Billing.Gateway.infer_order_flags(tx.id, tx.planId)

            verify_midtrans_transaction(conn, user_id, tx, flags)
        end
    end
  end

  defp verify_midtrans_transaction(conn, user_id, tx, flags) do
    midtrans = Anticeil.Features.Billing.Gateway.check_midtrans_order_status(tx.id)

    cond do
      not midtrans.configured ->
        conn
        |> put_status(503)
        |> json(%{
          success: false,
          status: tx.status,
          message: "Gateway pembayaran belum dikonfigurasi."
        })

      midtrans.isPaid ->
        result =
          Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
            orderId: tx.id,
            planId: flags.planId,
            targetUserId: user_id,
            itemDesc: tx.description,
            paymentType: midtrans.paymentType,
            gateway: "midtrans",
            isGift: flags.isGift,
            isShop: flags.isShop,
            isBoost: flags.isBoost,
            count: flags.count
          })

        json(conn, result)

      midtrans.isFailed ->
        Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
          orderId: tx.id,
          targetUserId: user_id,
          status: "failed",
          paymentType: midtrans.paymentType,
          gateway: "midtrans"
        })

        json(conn, %{
          success: false,
          status: "failed",
          message: "Pembayaran Midtrans #{midtrans.txStatus}."
        })

      true ->
        json(conn, %{
          success: false,
          status: midtrans.txStatus || "pending",
          message: midtrans.statusMessage || "Pembayaran masih menunggu penyelesaian."
        })
    end
  end

  def cancel_transaction(conn, %{"id" => id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        tx =
          Enum.find(
            Anticeil.Features.Billing.State.load_user_transactions(user_id),
            &(&1.id == id)
          )

        cond do
          is_nil(tx) ->
            conn
            |> put_status(404)
            |> json(%{success: false, message: "Transaksi tidak ditemukan."})

          tx.status == "settlement" ->
            conn
            |> put_status(400)
            |> json(%{
              success: false,
              message: "Transaksi yang sudah lunas tidak dapat dibatalkan."
            })

          true ->
            Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
              orderId: id,
              targetUserId: user_id,
              status: "canceled"
            })

            json(conn, %{
              success: true,
              id: id,
              status: "canceled",
              message: "Tagihan tertunda dibatalkan."
            })
        end
    end
  end
end
