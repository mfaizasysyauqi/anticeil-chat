defmodule AnticeilChatApiWeb.BillingGatewayController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Net}

  alias AnticeilChatApi.Features.Billing.{
    Checkout,
    Dew,
    Fulfillment,
    Gateway,
    Mayar,
    Shop,
    State,
    Transactions
  }

  def mayar_checkout(conn, body) do
    if not Mayar.is_configured() do
      json(conn, %{configured: false, paymentUrl: "", orderId: ""})
    else
      dew_only_block =
        if body["isShop"] or body["itemId"] do
          stored_items = Kv.get("community_shop_items", [])

          target_item =
            if(is_list(stored_items),
              do: Enum.find(stored_items, &(is_map(&1) and &1["id"] == body["itemId"])),
              else: nil
            ) ||
              (body["itemId"] && Shop.builtin_shop_catalog()[to_string(body["itemId"])])

          if body["allowDew"] == true or Shop.is_dew_only_shop_item(target_item) do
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
          meta = resolve_meta_or_reply(conn, body)
          do_mayar_checkout(meta, conn, body)
      end
    end
  end

  defp do_mayar_checkout(meta, conn, body) do
    redirect_url =
      Net.resolve_allowed_redirect_url(
        body["redirectUrl"],
        "/?mayarOrder=#{URI.encode_www_form(meta.orderId)}"
      )

    try do
      payment_link =
        Mayar.create_payment_link(%{
          name: meta.userName,
          email: meta.userEmail,
          amount: meta.grossAmount,
          redirectUrl: redirect_url,
          description: "#{meta.itemName} (#{meta.orderId})"
        })

      Transactions.record_billing_transaction(%{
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

      Kv.set(
        "mayar_order_#{meta.orderId}",
        meta
        |> stringify()
        |> Map.put("paymentId", payment_link.id)
        |> Map.put("paymentUrl", payment_link.link)
      )

      Kv.set("mayar_payment_#{payment_link.id}", %{"orderId" => meta.orderId})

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
            case payment_id && Kv.get("mayar_payment_#{payment_id}", %{}) do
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
    cached = Kv.get("mayar_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Db.query(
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
        credited = Kv.get("mayar_dew_credited_#{order_id}", nil)
        new_balance = Dew.load_user_dew_balance(target_user_id)

        json(conn, %{
          success: true,
          status: "settlement",
          plan: plan_id,
          dewGranted: (is_map(credited) && credited["dewGranted"]) || 0,
          newBalance: new_balance,
          message: "Pembayaran Mayar sudah terverifikasi!"
        })

      not Mayar.is_configured() or resolved_payment_id in [nil, ""] ->
        json(conn, %{success: false, status: "pending", message: "Pembayaran Mayar belum selesai"})

      true ->
        case Mayar.get_payment_status(resolved_payment_id) do
          %{isPaid: true} ->
            result =
              Fulfillment.fulfill_billing_order(%{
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
    if not Mayar.verify_webhook_token(conn) do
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
      (payment_id && Kv.get("mayar_payment_#{payment_id}", %{})["orderId"]) ||
        match_order_id(data["productDescription"])

    if order_id in [nil, ""] do
      json(conn, %{ok: true, matched: false})
    else
      cached = Kv.get("mayar_order_#{order_id}", nil)
      cached = if is_map(cached), do: cached, else: %{}

      tx =
        case Db.query(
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
      expected_amount = (tx && to_amount(tx["amount"])) || to_amount(cached["grossAmount"])

      if target_user_id in ["", "me"] do
        conn |> put_status(400) |> json(%{ok: false, message: "Order owner not found"})
      else
        paid_amount = to_amount(data["amount"] || data["nominal"])

        if expected_amount > 0 and paid_amount > 0 and round(paid_amount) < round(expected_amount) do
          conn |> put_status(400) |> json(%{ok: false, message: "Payment amount mismatch"})
        else
          Fulfillment.fulfill_billing_order(%{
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

  def midtrans_token(conn, body) do
    meta = resolve_meta_or_reply(conn, body)

    case meta do
      %Plug.Conn{} = conn ->
        conn

      meta ->
        %{serverKey: server_key, clientKey: client_key, isProduction: is_production} =
          Gateway.get_midtrans_config()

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
          Transactions.record_billing_transaction(%{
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

          Kv.set("midtrans_order_#{meta.orderId}", stringify(meta))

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
          midtrans = Gateway.check_midtrans_order_status(order_id)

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
    cached = Kv.get("midtrans_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Db.query(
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
      flags = Gateway.infer_order_flags(order_id, db_plan_id)

      cond do
        midtrans.isPaid ->
          result =
            Fulfillment.fulfill_billing_order(%{
              orderId: order_id,
              planId: flags.planId,
              targetUserId: target_user_id,
              itemDesc: item_desc,
              paymentType: midtrans.paymentType,
              gateway: "midtrans",
              cycle: cached["cycle"],
              isGift: get_or(cached, "isGiftOrder", flags.isGift),
              isShop: get_or(cached, "isShopOrder", flags.isShop),
              itemId: cached["itemId"],
              isBoost: get_or(cached, "isBoostOrder", flags.isBoost),
              count: get_or(cached, "count", flags.count)
            })

          json(conn, result)

        midtrans.isFailed ->
          Transactions.update_billing_transaction_status(%{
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
      %{serverKey: server_key} = Gateway.get_midtrans_config()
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

        if not constant_time_hex_equal(expected_hex, incoming_sig) do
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

    cached = Kv.get("midtrans_order_#{order_id}", nil)
    cached = if is_map(cached), do: cached, else: %{}

    tx =
      case Db.query(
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
    expected_amount = (tx && to_amount(tx["amount"])) || to_amount(cached["grossAmount"])
    paid_amount = to_amount(body["gross_amount"])

    flags = Gateway.infer_order_flags(order_id, db_plan_id)

    cond do
      target_user_id in ["", "me"] ->
        :ok

      expected_amount > 0 and round(paid_amount) < round(expected_amount) ->
        :ok

      is_paid ->
        Fulfillment.fulfill_billing_order(%{
          orderId: order_id,
          planId: flags.planId,
          targetUserId: target_user_id,
          itemDesc: item_desc,
          paymentType: body["payment_type"] || "midtrans",
          gateway: "midtrans",
          cycle: cached["cycle"],
          isGift: get_or(cached, "isGiftOrder", flags.isGift),
          isShop: get_or(cached, "isShopOrder", flags.isShop),
          itemId: cached["itemId"],
          isBoost: get_or(cached, "isBoostOrder", flags.isBoost),
          count: get_or(cached, "count", flags.count)
        })

        :ok

      is_failed ->
        Transactions.update_billing_transaction_status(%{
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

  def verify_transaction(conn, %{"id" => id}) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        tx = Enum.find(State.load_user_transactions(user_id), &(&1.id == id))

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
            cached_mayar = Kv.get("mayar_order_#{tx.id}", nil)

            flags =
              Gateway.infer_order_flags(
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
    if not Mayar.is_configured() do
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
        status_info = Mayar.get_payment_status(payment_id)

        cond do
          status_info.isPaid ->
            result =
              Fulfillment.fulfill_billing_order(%{
                orderId: tx.id,
                planId: (is_map(cached_mayar) && cached_mayar["planId"]) || flags.planId,
                targetUserId: user_id,
                itemDesc: tx.description,
                paymentType: "mayar",
                gateway: "mayar",
                cycle: is_map(cached_mayar) && cached_mayar["cycle"],
                isGift: get_or(cached_mayar || %{}, "isGiftOrder", flags.isGift),
                isShop: get_or(cached_mayar || %{}, "isShopOrder", flags.isShop),
                itemId: is_map(cached_mayar) && cached_mayar["itemId"],
                isBoost: get_or(cached_mayar || %{}, "isBoostOrder", flags.isBoost),
                count: get_or(cached_mayar || %{}, "count", flags.count)
              })

            json(conn, result)

          status_info.status in ["expired", "expire", "failed", "canceled", "cancelled"] ->
            Transactions.update_billing_transaction_status(%{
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
    midtrans = Gateway.check_midtrans_order_status(tx.id)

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
          Fulfillment.fulfill_billing_order(%{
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
        Transactions.update_billing_transaction_status(%{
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
        tx = Enum.find(State.load_user_transactions(user_id), &(&1.id == id))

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
            Transactions.update_billing_transaction_status(%{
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

  defp resolve_meta_or_reply(conn, body) do
    user_id =
      conn.assigns[:principal]
      |> then(fn principal ->
        if principal, do: to_string(principal["id"] || principal["sub"] || ""), else: ""
      end)

    try do
      Checkout.resolve_order_pricing_and_meta(user_id, body)
    rescue
      error ->
        message = Exception.message(error)

        status_code =
          cond do
            String.contains?(message, "AUTHENTICATION_REQUIRED") -> 401
            String.contains?(message, "FAMILY_SPENDING_CAP_EXCEEDED") -> 403
            true -> 400
          end

        error_code =
          cond do
            String.contains?(message, "FAMILY_SPENDING_CAP_EXCEEDED") ->
              "FAMILY_SPENDING_CAP_EXCEEDED"

            String.contains?(message, "AUTHENTICATION_REQUIRED") ->
              "AUTHENTICATION_REQUIRED"

            true ->
              message |> String.split(":") |> List.first()
          end

        clean_message =
          String.replace(
            message,
            ~r/^(FAMILY_SPENDING_CAP_EXCEEDED|AUTHENTICATION_REQUIRED):\s*/,
            ""
          )

        conn
        |> put_status(status_code)
        |> json(%{
          error: error_code,
          message:
            if(clean_message == "", do: "Item tidak valid untuk checkout.", else: clean_message)
        })
    end
  end

  defp match_order_id(product_description) when is_binary(product_description) do
    case Regex.run(~r/AC-[A-Z0-9-]+|ATC-\d+-[A-Z0-9]+/, product_description) do
      [match] -> match
      _ -> nil
    end
  end

  defp match_order_id(_), do: nil

  defp constant_time_hex_equal(a, b) when is_binary(a) and is_binary(b) do
    with true <- byte_size(a) == byte_size(b),
         true <- Regex.match?(~r/^[0-9a-f]+$/, a) and Regex.match?(~r/^[0-9a-f]+$/, b) do
      :crypto.hash_equals(a, b)
    else
      _ -> false
    end
  end

  defp constant_time_hex_equal(_, _), do: false

  defp to_amount(value) when is_number(value), do: value

  defp to_amount(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_amount(_), do: 0

  defp get_or(map, key, default) do
    cond do
      is_map(map) and Map.has_key?(map, key) -> map[key]
      true -> default
    end
  end

  defp stringify(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end
end
