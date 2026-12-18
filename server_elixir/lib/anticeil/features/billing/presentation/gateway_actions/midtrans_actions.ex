defmodule Anticeil.Features.Billing.Presentation.GatewayActions.MidtransActions do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers

  require Logger

  alias Anticeil.Features.Billing.Presentation.GatewayActions.Support

  def midtrans_token(conn, body) do
    meta = Support.resolve_meta_or_reply(conn, body)

    case meta do
      %Plug.Conn{} = conn ->
        conn

      meta ->
        if not Anticeil.Features.Billing.Midtrans.is_configured() do
          conn
          |> put_status(503)
          |> json(%{
            configured: false,
            error: "MIDTRANS_NOT_CONFIGURED",
            message: "Payment gateway belum dikonfigurasi di server."
          })
        else
          do_midtrans_token(conn, meta)
        end
    end
  end

  defp do_midtrans_token(conn, meta) do
    snap_options =
      Anticeil.Features.Billing.Gateway.snap_payment_options(
        Anticeil.Features.Billing.State.default_payment_method(meta.currentUserId)
      )

    case Anticeil.Features.Billing.Midtrans.create_snap_transaction(%{
           orderId: meta.orderId,
           grossAmount: meta.grossAmount,
           itemName: meta.itemName,
           planId: meta.planId,
           userName: meta.userName,
           userEmail: meta.userEmail,
           userId: meta.currentUserId,
           enabledPayments: snap_options.enabledPayments
         }) do
      {:ok, %{snapToken: token, redirectUrl: redirect_url, clientKey: client_key, isProduction: is_production}} ->
        Anticeil.Features.Billing.Transactions.record_billing_transaction(%{
          id: meta.orderId,
          userId: meta.currentUserId,
          planId: meta.planId,
          description: meta.itemName,
          amount: meta.grossAmount,
          currency: "IDR",
          status: "pending",
          snapToken: token,
          paymentType: "midtrans",
          gateway: "midtrans",
          paymentUrl: redirect_url || nil
        })

        Anticeil.Core.Kv.set("midtrans_order_#{meta.orderId}", Support.stringify(meta))

        json(conn, %{
          snapToken: token,
          redirectUrl: redirect_url,
          orderId: meta.orderId,
          clientKey: client_key,
          isProduction: is_production
        })

      {:error, message} ->
        conn |> put_status(502) |> json(%{error: message})
    end
  end

  def midtrans_verify(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        order_id = body["orderId"]

        cond do
          order_id in [nil, ""] ->
            conn |> put_status(400) |> json(%{success: false, message: "orderId diperlukan"})

          not Anticeil.Features.Billing.Midtrans.is_configured() ->
            conn
            |> put_status(503)
            |> json(%{
              success: false,
              message: "Midtrans payment gateway belum dikonfigurasi."
            })

          true ->
            case settle_order(order_id, user_id) do
              {:forbidden, payload} ->
                conn |> put_status(403) |> json(payload)

              {_status, payload} ->
                json(conn, payload)
            end
        end
    end
  end

  def settle_order(order_id, viewer_user_id \\ nil) do
    cached = Anticeil.Core.Kv.get("midtrans_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Anticeil.Core.Db.query(
             "SELECT user_id, plan_id, description, amount, snap_token FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1",
             [order_id]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    target_user_id = (tx && tx["user_id"]) || cached["currentUserId"] || viewer_user_id || ""

    if viewer_user_id != nil and target_user_id != viewer_user_id do
      {:forbidden, %{success: false, message: "Anda tidak memiliki akses ke pesanan ini."}}
    else
      db_plan_id = (tx && tx["plan_id"]) || cached["planId"] || ""
      item_desc = (tx && tx["description"]) || cached["itemName"] || ""
      flags = Anticeil.Features.Billing.Gateway.infer_order_flags(order_id, db_plan_id)
      payment = payment_status(order_id, tx)

      cond do
        payment.isPaid ->
          persist_saved_card(target_user_id, payment)

          result =
            Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
              orderId: order_id,
              planId: flags.planId,
              targetUserId: target_user_id,
              itemDesc: item_desc,
              paymentType: payment.paymentType,
              gateway: "midtrans",
              cycle: cached["cycle"],
              isGift: Support.get_or(cached, "isGiftOrder", flags.isGift),
              isShop: Support.get_or(cached, "isShopOrder", flags.isShop),
              itemId: cached["itemId"],
              isBoost: Support.get_or(cached, "isBoostOrder", flags.isBoost),
              count: Support.get_or(cached, "count", flags.count)
            })

          {:settled, result}

        payment.isFailed ->
          Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
            orderId: order_id,
            targetUserId: target_user_id,
            status: "failed",
            paymentType: payment.paymentType,
            gateway: "midtrans"
          })

          {:failed,
           %{
             success: false,
             status: payment.txStatus || "unknown",
             message: payment.statusMessage || "Pembayaran belum diselesaikan"
           }}

        true ->
          {:pending,
           %{
             success: false,
             status: payment.txStatus || "unknown",
             message: payment.statusMessage || "Pembayaran belum diselesaikan"
           }}
      end
    end
  end

  defp payment_status(order_id, tx) do
    snap_token = tx && tx["snap_token"]

    if is_binary(snap_token) and String.trim(snap_token) != "" do
      Anticeil.Features.Billing.Midtrans.check_snap_transaction_status(snap_token)
    else
      Anticeil.Features.Billing.Gateway.check_midtrans_order_status(order_id)
    end
  end

  def midtrans_webhook(conn, body) do
    order_id = body["order_id"]

    cond do
      order_id in [nil, ""] ->
        conn |> put_status(400) |> json(%{ok: false, message: "Missing order_id"})

      not Anticeil.Features.Billing.Midtrans.verify_notification_signature(body) ->
        Logger.warning(
          "Midtrans notification ignored: invalid signature for order #{order_id}. " <>
            "Pastikan server key di dashboard Midtrans sama dengan AP_MIDTRANS_SERVER_KEY."
        )

        json(conn, %{status: "ignored"})

      true ->
        process_midtrans_webhook(order_id, body)
        json(conn, %{status: "ok"})
    end
  end

  defp process_midtrans_webhook(order_id, body) do
    tx_status = body["transaction_status"] |> to_string() |> String.downcase()
    fraud_status = body["fraud_status"] |> to_string() |> String.downcase()

    is_paid = tx_status == "settlement" or (tx_status == "capture" and fraud_status == "accept")
    is_failed = tx_status in ["expire", "cancel", "deny", "failure"]

    cached = Anticeil.Core.Kv.get("midtrans_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Anticeil.Core.Db.query(
             "SELECT user_id, plan_id, description, amount FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1",
             [
               order_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    target_user_id = (tx && tx["user_id"]) || cached["currentUserId"] || ""
    db_plan_id = (tx && tx["plan_id"]) || cached["planId"] || ""
    item_desc = (tx && tx["description"]) || cached["itemName"] || ""

    expected_amount =
      (tx && Support.to_amount(tx["amount"])) || Support.to_amount(cached["grossAmount"])

    paid_amount = Support.to_amount(body["gross_amount"])

    flags = Anticeil.Features.Billing.Gateway.infer_order_flags(order_id, db_plan_id)

    if is_paid do
      Anticeil.Features.Copilot.Data.TopupSettlement.settle(order_id, paid_amount)
    end

    cond do
      target_user_id in ["", "me"] ->
        :ok

      expected_amount > 0 and round(paid_amount) < round(expected_amount) ->
        :ok

      is_paid ->
        persist_saved_card(target_user_id, body)

        Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
          orderId: order_id,
          planId: flags.planId,
          targetUserId: target_user_id,
          itemDesc: item_desc,
          paymentType: body["payment_type"] || "midtrans",
          gateway: "midtrans",
          cycle: cached["cycle"],
          isGift: Support.get_or(cached, "isGiftOrder", flags.isGift),
          isShop: Support.get_or(cached, "isShopOrder", flags.isShop),
          itemId: cached["itemId"],
          isBoost: Support.get_or(cached, "isBoostOrder", flags.isBoost),
          count: Support.get_or(cached, "count", flags.count)
        })

        :ok

      is_failed ->
        Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
          orderId: order_id,
          targetUserId: target_user_id,
          status: "failed",
          paymentType: body["payment_type"] || "midtrans",
          gateway: "midtrans"
        })

        :ok

      true ->
        :ok
    end
  end

  defp persist_saved_card(user_id, data) do
    Anticeil.Features.Billing.State.save_midtrans_card_token(user_id, %{
      tokenId: pick(data, "saved_token_id", :savedTokenId),
      maskedCard: pick(data, "masked_card", :maskedCard),
      expiresAt: pick(data, "saved_token_id_expired_at", :savedTokenExpiresAt)
    })
  end

  defp pick(map, string_key, atom_key) when is_map(map) do
    map[string_key] || map[atom_key]
  end

  defp pick(_map, _string_key, _atom_key), do: nil
end
