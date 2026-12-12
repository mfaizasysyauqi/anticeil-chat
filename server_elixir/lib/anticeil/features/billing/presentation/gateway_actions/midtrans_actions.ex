defmodule Anticeil.Features.Billing.Presentation.GatewayActions.MidtransActions do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers

  alias Anticeil.Features.Billing.Presentation.GatewayActions.Support

  def midtrans_token(conn, body) do
    meta = Support.resolve_meta_or_reply(conn, body)

    case meta do
      %Plug.Conn{} = conn ->
        conn

      meta ->
        %{serverKey: server_key, clientKey: client_key, isProduction: is_production} =
          Anticeil.Features.Billing.Gateway.get_midtrans_config()

        if server_key == "" do
          conn
          |> put_status(503)
          |> json(%{
            configured: false,
            error: "MIDTRANS_NOT_CONFIGURED",
            message: "Payment gateway belum dikonfigurasi di server."
          })
        else
          do_midtrans_token(conn, meta, server_key, client_key, is_production)
        end
    end
  end

  defp do_midtrans_token(conn, meta, server_key, client_key, is_production) do
    auth = Base.encode64("#{server_key}:")

    endpoint =
      if is_production,
        do: "https://app.midtrans.com/snap/v1/transactions",
        else: "https://app.sandbox.midtrans.com/snap/v1/transactions"

    response =
      Req.post(endpoint,
        json: %{
          transaction_details: %{order_id: meta.orderId, gross_amount: meta.grossAmount},
          customer_details: %{first_name: meta.userName, email: meta.userEmail},
          item_details: [
            %{id: meta.planId, price: meta.grossAmount, quantity: 1, name: meta.itemName}
          ]
        },
        headers: [{"accept", "application/json"}, {"authorization", "Basic #{auth}"}],
        retry: false
      )

    case response do
      {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
        if data["token"] in [nil, ""] do
          error =
            (is_list(data["error_messages"]) && List.first(data["error_messages"])) ||
              "Gagal membuat token pembayaran Midtrans"

          conn |> put_status(502) |> json(%{error: error})
        else
          Anticeil.Features.Billing.Transactions.record_billing_transaction(%{
            id: meta.orderId,
            userId: meta.currentUserId,
            planId: meta.planId,
            description: meta.itemName,
            amount: meta.grossAmount,
            currency: "IDR",
            status: "pending",
            snapToken: data["token"],
            paymentType: "midtrans",
            gateway: "midtrans",
            paymentUrl: data["redirect_url"] || nil
          })

          Anticeil.Core.Kv.set("midtrans_order_#{meta.orderId}", Support.stringify(meta))

          json(conn, %{
            snapToken: data["token"],
            redirectUrl: data["redirect_url"],
            orderId: meta.orderId,
            clientKey: client_key
          })
        end

      {:ok, %{body: data}} ->
        error =
          (is_map(data) && is_list(data["error_messages"]) && List.first(data["error_messages"])) ||
            "Gagal membuat token pembayaran Midtrans"

        conn |> put_status(502) |> json(%{error: error})

      _ ->
        conn |> put_status(500) |> json(%{error: "Gagal menghubungi Midtrans"})
    end
  end

  def midtrans_verify(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        order_id = body["orderId"]

        if order_id in [nil, ""] do
          conn |> put_status(400) |> json(%{success: false, message: "orderId diperlukan"})
        else
          midtrans = Anticeil.Features.Billing.Gateway.check_midtrans_order_status(order_id)

          if not midtrans.configured do
            conn
            |> put_status(503)
            |> json(%{success: false, message: "Midtrans payment gateway belum dikonfigurasi."})
          else
            do_midtrans_verify(conn, user_id, order_id, midtrans)
          end
        end
    end
  end

  defp do_midtrans_verify(conn, user_id, order_id, midtrans) do
    cached = Anticeil.Core.Kv.get("midtrans_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Anticeil.Core.Db.query(
             "SELECT user_id, plan_id, description FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1",
             [
               order_id
             ]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    target_user_id = (tx && tx["user_id"]) || cached["currentUserId"] || user_id
    db_plan_id = (tx && tx["plan_id"]) || cached["planId"] || ""
    item_desc = (tx && tx["description"]) || cached["itemName"] || ""

    if target_user_id != user_id do
      conn
      |> put_status(403)
      |> json(%{success: false, message: "Anda tidak memiliki akses ke pesanan ini."})
    else
      flags = Anticeil.Features.Billing.Gateway.infer_order_flags(order_id, db_plan_id)

      cond do
        midtrans.isPaid ->
          result =
            Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
              orderId: order_id,
              planId: flags.planId,
              targetUserId: target_user_id,
              itemDesc: item_desc,
              paymentType: midtrans.paymentType,
              gateway: "midtrans",
              cycle: cached["cycle"],
              isGift: Support.get_or(cached, "isGiftOrder", flags.isGift),
              isShop: Support.get_or(cached, "isShopOrder", flags.isShop),
              itemId: cached["itemId"],
              isBoost: Support.get_or(cached, "isBoostOrder", flags.isBoost),
              count: Support.get_or(cached, "count", flags.count)
            })

          json(conn, result)

        midtrans.isFailed ->
          Anticeil.Features.Billing.Transactions.update_billing_transaction_status(%{
            orderId: order_id,
            targetUserId: target_user_id,
            status: "failed",
            paymentType: midtrans.paymentType,
            gateway: "midtrans"
          })

          json(conn, %{
            success: false,
            status: midtrans.txStatus || "unknown",
            message: midtrans.statusMessage || "Pembayaran belum diselesaikan"
          })

        true ->
          json(conn, %{
            success: false,
            status: midtrans.txStatus || "unknown",
            message: midtrans.statusMessage || "Pembayaran belum diselesaikan"
          })
      end
    end
  end

  def midtrans_webhook(conn, body) do
    order_id = body["order_id"]

    if order_id in [nil, ""] do
      conn |> put_status(400) |> json(%{ok: false, message: "Missing order_id"})
    else
      %{serverKey: server_key} = Anticeil.Features.Billing.Gateway.get_midtrans_config()
      incoming_sig = body["signature_key"] |> to_string() |> String.trim() |> String.downcase()

      if server_key == "" or incoming_sig == "" do
        conn
        |> put_status(401)
        |> json(%{ok: false, message: "Missing Midtrans signature verification key"})
      else
        expected_hex =
          :crypto.hash(
            :sha512,
            "#{order_id}#{body["status_code"] || ""}#{body["gross_amount"] || ""}#{server_key}"
          )
          |> Base.encode16(case: :lower)

        if not Support.constant_time_hex_equal(expected_hex, incoming_sig) do
          conn |> put_status(401) |> json(%{ok: false, message: "Invalid Midtrans signature"})
        else
          process_midtrans_webhook(order_id, body)
          json(conn, %{status: "ok"})
        end
      end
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

    cond do
      target_user_id in ["", "me"] ->
        :ok

      expected_amount > 0 and round(paid_amount) < round(expected_amount) ->
        :ok

      is_paid ->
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
end
