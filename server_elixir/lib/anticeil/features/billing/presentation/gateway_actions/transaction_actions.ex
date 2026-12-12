defmodule Anticeil.Features.Billing.Presentation.GatewayActions.TransactionActions do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers

  alias Anticeil.Features.Billing.Presentation.GatewayActions.Support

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
            cached_mayar = Anticeil.Core.Kv.get("mayar_order_#{tx.id}", nil)

            flags =
              Anticeil.Features.Billing.Gateway.infer_order_flags(
                tx.id,
                tx.planId || (is_map(cached_mayar) && cached_mayar["planId"])
              )

            gateway_lower = String.downcase(to_string(tx.gateway))

            is_mayar =
              String.contains?(gateway_lower, "mayar") or
                String.starts_with?(to_string(tx.snapToken || ""), "mayar_") or
                is_map(cached_mayar)

            if is_mayar do
              verify_mayar_transaction(conn, user_id, tx, cached_mayar, flags)
            else
              verify_midtrans_transaction(conn, user_id, tx, flags)
            end
        end
    end
  end

  defp verify_mayar_transaction(conn, user_id, tx, cached_mayar, flags) do
    if not Anticeil.Features.Billing.Mayar.is_configured() do
      conn
      |> put_status(503)
      |> json(%{success: false, status: tx.status, message: "Mayar gateway belum dikonfigurasi."})
    else
      payment_id =
        (is_map(cached_mayar) && cached_mayar["paymentId"]) ||
          if(is_binary(tx.snapToken),
            do: String.replace_prefix(tx.snapToken, "mayar_", ""),
            else: ""
          )

      if payment_id in [nil, ""] do
        json(conn, %{
          success: false,
          status: "pending",
          message: "ID pembayaran Mayar tidak ditemukan."
        })
      else
        status_info = Anticeil.Features.Billing.Mayar.get_payment_status(payment_id)

        cond do
          status_info.isPaid ->
            result =
              Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
                orderId: tx.id,
                planId: (is_map(cached_mayar) && cached_mayar["planId"]) || flags.planId,
                targetUserId: user_id,
                itemDesc: tx.description,
                paymentType: "mayar",
                gateway: "mayar",
                cycle: is_map(cached_mayar) && cached_mayar["cycle"],
                isGift: Support.get_or(cached_mayar || %{}, "isGiftOrder", flags.isGift),
                isShop: Support.get_or(cached_mayar || %{}, "isShopOrder", flags.isShop),
                itemId: is_map(cached_mayar) && cached_mayar["itemId"],
                isBoost: Support.get_or(cached_mayar || %{}, "isBoostOrder", flags.isBoost),
                count: Support.get_or(cached_mayar || %{}, "count", flags.count)
              })

            json(conn, result)

          status_info.status in ["expired", "expire", "failed", "canceled", "cancelled"] ->
            Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
              orderId: tx.id,
              targetUserId: user_id,
              status: "failed"
            })

            json(conn, %{
              success: false,
              status: "failed",
              message: "Pembayaran Mayar berstatus #{status_info.status}."
            })

          true ->
            json(conn, %{
              success: false,
              status: if(status_info.status == "", do: "pending", else: status_info.status),
              message: "Pembayaran Mayar belum diselesaikan."
            })
        end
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
