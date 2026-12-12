defmodule Anticeil.Features.Billing.Presentation.GatewayActions.MayarActions do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]
  import AnticeilWeb.Helpers

  alias Anticeil.Features.Billing.Presentation.GatewayActions.Support

  def mayar_checkout(conn, body) do
    if not Anticeil.Features.Billing.Mayar.is_configured() do
      json(conn, %{configured: false, paymentUrl: "", orderId: ""})
    else
      dew_only_block =
        if body["isShop"] or body["itemId"] do
          stored_items = Anticeil.Core.Kv.get("community_shop_items", [])

          target_item =
            if(is_list(stored_items),
              do: Enum.find(stored_items, &(is_map(&1) and &1["id"] == body["itemId"])),
              else: nil
            ) ||
              (body["itemId"] &&
                 Anticeil.Features.Billing.Shop.builtin_shop_catalog()[to_string(body["itemId"])])

          if body["allowDew"] == true or
               Anticeil.Features.Billing.Shop.is_dew_only_shop_item(target_item) do
            conn
            |> put_status(400)
            |> json(%{
              configured: true,
              paymentUrl: "",
              orderId: "",
              error: "DEW_ONLY_ITEM",
              message: "Item Toko Dew hanya dapat dibeli menggunakan saldo Dew, bukan uang asli."
            })
          end
        end

      case dew_only_block do
        %Plug.Conn{} = conn ->
          conn

        _ ->
          meta = Support.resolve_meta_or_reply(conn, body)
          do_mayar_checkout(meta, conn, body)
      end
    end
  end

  defp do_mayar_checkout(meta, conn, body) do
    redirect_url =
      Anticeil.Core.Net.resolve_allowed_redirect_url(
        body["redirectUrl"],
        "/?mayarOrder=#{URI.encode_www_form(meta.orderId)}"
      )

    try do
      payment_link =
        Anticeil.Features.Billing.Mayar.create_payment_link(%{
          name: meta.userName,
          email: meta.userEmail,
          amount: meta.grossAmount,
          redirectUrl: redirect_url,
          description: "#{meta.itemName} (#{meta.orderId})"
        })

      Anticeil.Features.Billing.Transactions.record_billing_transaction(%{
        id: meta.orderId,
        userId: meta.currentUserId,
        planId: meta.planId,
        description: meta.itemName,
        amount: meta.grossAmount,
        currency: "IDR",
        status: "pending",
        snapToken: "mayar_#{payment_link.id}",
        paymentType: "mayar",
        gateway: "mayar",
        paymentUrl: payment_link.link
      })

      Anticeil.Core.Kv.set(
        "mayar_order_#{meta.orderId}",
        meta
        |> Support.stringify()
        |> Map.put("paymentId", payment_link.id)
        |> Map.put("paymentUrl", payment_link.link)
      )

      Anticeil.Core.Kv.set("mayar_payment_#{payment_link.id}", %{"orderId" => meta.orderId})

      json(conn, %{
        configured: true,
        paymentId: payment_link.id,
        paymentUrl: payment_link.link,
        orderId: meta.orderId
      })
    rescue
      error ->
        json(conn, %{
          configured: true,
          paymentUrl: "",
          orderId: meta.orderId,
          error: Exception.message(error)
        })
    end
  end

  def mayar_verify(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, auth_user_id, conn} ->
        order_id = body["orderId"]
        payment_id = body["paymentId"]

        resolved_order_id =
          order_id ||
            case payment_id && Anticeil.Core.Kv.get("mayar_payment_#{payment_id}", %{}) do
              %{"orderId" => id} -> id
              _ -> nil
            end

        if resolved_order_id in [nil, ""] do
          conn
          |> put_status(400)
          |> json(%{success: false, message: "orderId atau paymentId wajib diisi"})
        else
          do_mayar_verify(conn, auth_user_id, resolved_order_id, payment_id)
        end
    end
  end

  defp do_mayar_verify(conn, auth_user_id, order_id, payment_id) do
    cached = Anticeil.Core.Kv.get("mayar_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Anticeil.Core.Db.query(
             "SELECT user_id, plan_id, description, status, snap_token FROM anticeil_billing_transactions WHERE id = $1 LIMIT 1",
             [order_id]
           ) do
        {:ok, [row | _]} -> row
        _ -> nil
      end

    resolved_payment_id =
      payment_id || cached["paymentId"] ||
        if(tx && is_binary(tx["snap_token"]) && String.starts_with?(tx["snap_token"], "mayar_"),
          do: String.replace_prefix(tx["snap_token"], "mayar_", ""),
          else: nil
        )

    plan_id = (tx && tx["plan_id"]) || cached["planId"] || "nectar_boost"
    target_user_id = (tx && tx["user_id"]) || cached["currentUserId"] || auth_user_id
    item_desc = (tx && tx["description"]) || cached["itemName"] || ""

    cond do
      target_user_id != auth_user_id ->
        conn
        |> put_status(403)
        |> json(%{success: false, message: "Anda tidak memiliki akses ke pesanan ini."})

      tx && tx["status"] == "settlement" ->
        credited = Anticeil.Core.Kv.get("mayar_dew_credited_#{order_id}", nil)
        new_balance = Anticeil.Features.Billing.Dew.load_user_dew_balance(target_user_id)

        json(conn, %{
          success: true,
          status: "settlement",
          plan: plan_id,
          dewGranted: (is_map(credited) && credited["dewGranted"]) || 0,
          newBalance: new_balance,
          message: "Pembayaran Mayar sudah terverifikasi!"
        })

      not Anticeil.Features.Billing.Mayar.is_configured() or resolved_payment_id in [nil, ""] ->
        json(conn, %{success: false, status: "pending", message: "Pembayaran Mayar belum selesai"})

      true ->
        case Anticeil.Features.Billing.Mayar.get_payment_status(resolved_payment_id) do
          %{isPaid: true} ->
            result =
              Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
                orderId: order_id,
                planId: plan_id,
                targetUserId: target_user_id,
                itemDesc: item_desc,
                paymentType: "mayar",
                gateway: "mayar",
                cycle: cached["cycle"],
                isGift: cached["isGiftOrder"] == true or String.contains?(order_id, "-GFT-"),
                isShop: cached["isShopOrder"] == true or String.contains?(order_id, "-SHP-"),
                itemId: cached["itemId"],
                isBoost: cached["isBoostOrder"] == true or String.contains?(order_id, "-BST-"),
                count: cached["count"] || 1
              })

            json(conn, result)

          %{status: status} ->
            json(conn, %{
              success: false,
              status: if(status == "", do: "pending", else: status),
              message: "Pembayaran Mayar belum selesai."
            })
        end
    end
  end

  def mayar_webhook(conn, payload) do
    if not Anticeil.Features.Billing.Mayar.verify_webhook_token(conn) do
      conn |> put_status(401) |> json(%{ok: false, message: "Invalid Mayar webhook token"})
    else
      event = payload["event"] |> to_string() |> String.downcase()
      data = payload["data"] || payload
      status = data["status"] |> to_string() |> String.downcase()

      is_paid = event == "payment.received" or status in ["paid", "settled", "success"]

      if not is_paid do
        json(conn, %{ok: true, ignored: true})
      else
        process_mayar_webhook(data, conn)
      end
    end
  end

  defp process_mayar_webhook(data, conn) do
    payment_id = data["productId"] || data["paymentLinkId"] || data["id"]

    order_id =
      (payment_id && Anticeil.Core.Kv.get("mayar_payment_#{payment_id}", %{})["orderId"]) ||
        Support.match_order_id(data["productDescription"])

    if order_id in [nil, ""] do
      json(conn, %{ok: true, matched: false})
    else
      cached = Anticeil.Core.Kv.get("mayar_order_#{order_id}", nil)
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
      plan_id = (tx && tx["plan_id"]) || cached["planId"] || "nectar_boost"
      item_desc = (tx && tx["description"]) || cached["itemName"] || ""

      expected_amount =
        (tx && Support.to_amount(tx["amount"])) || Support.to_amount(cached["grossAmount"])

      if target_user_id in ["", "me"] do
        conn |> put_status(400) |> json(%{ok: false, message: "Order owner not found"})
      else
        paid_amount = Support.to_amount(data["amount"] || data["nominal"])

        if expected_amount > 0 and paid_amount > 0 and round(paid_amount) < round(expected_amount) do
          conn |> put_status(400) |> json(%{ok: false, message: "Payment amount mismatch"})
        else
          Anticeil.Features.Billing.Fulfillment.fulfill_billing_order(%{
            orderId: order_id,
            planId: plan_id,
            targetUserId: target_user_id,
            itemDesc: item_desc,
            paymentType: "mayar",
            gateway: "mayar",
            cycle: cached["cycle"],
            isGift: cached["isGiftOrder"] == true or String.contains?(order_id, "-GFT-"),
            isShop: cached["isShopOrder"] == true or String.contains?(order_id, "-SHP-"),
            itemId: cached["itemId"],
            isBoost: cached["isBoostOrder"] == true or String.contains?(order_id, "-BST-"),
            count: cached["count"] || 1
          })

          json(conn, %{ok: true, matched: true, orderId: order_id})
        end
      end
    end
  end
end
