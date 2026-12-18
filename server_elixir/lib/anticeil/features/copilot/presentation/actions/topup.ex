defmodule Anticeil.Features.Copilot.Presentation.Actions.Topup do
  use AnticeilWeb, :controller

  import Anticeil.Features.Copilot.Presentation.Actions.Support

  alias Anticeil.Core.{Kv, Time, Users}
  alias Anticeil.Features.Billing.Midtrans
  alias Anticeil.Features.Copilot.{Entitlement, Types}
  alias Anticeil.Features.Copilot.Data.TopupSettlement

  def topup_checkout(conn, body) do
    with_user(conn, fn user_id, conn ->
      pack = Types.copilot_dew_packs()[to_string(body["packId"] || "")]

      if is_nil(pack) do
        conn |> put_status(400) |> json(%{ok: false, message: "Paket Dew tidak ditemukan."})
      else
        state = Entitlement.build_copilot_entitlement_state(user_id)

        amount_idr =
          if state.paygDiscountPct > 0 do
            round(pack.priceIdr * (100 - state.paygDiscountPct) / 100)
          else
            pack.priceIdr
          end

        order_id =
          "COPDEW-#{System.system_time(:millisecond)}-#{random_hex(3) |> String.upcase()}"

        profile = Users.get_db_user_profile(user_id)
        user_name = (profile && profile.name) || "Anticeil Member"
        user_email = (profile && profile.email) || "#{user_id}@anticeil.local"

        if not Midtrans.is_configured() do
          json(conn, %{
            ok: false,
            configured: false,
            gateway: "midtrans",
            orderId: order_id,
            message: "Midtrans gateway belum dikonfigurasi."
          })
        else
          snap_options =
            Anticeil.Features.Billing.Gateway.snap_payment_options(
              Anticeil.Features.Billing.State.default_payment_method(user_id)
            )

          case Midtrans.create_snap_transaction(%{
                 orderId: order_id,
                 grossAmount: amount_idr,
                 itemName: pack.name,
                 planId: "copilot_dew_#{pack.id}",
                 userName: user_name,
                 userEmail: user_email,
                 userId: user_id,
                 enabledPayments: snap_options.enabledPayments,
                 finishUrl: topup_return_url(body["redirectUrl"], order_id)
               }) do
            {:ok, %{snapToken: token, redirectUrl: redirect_url, clientKey: client_key, isProduction: is_production}} ->
              Kv.set("copilot_topup_order_#{order_id}", %{
                "orderId" => order_id,
                "userId" => user_id,
                "packId" => pack.id,
                "dewAmount" => pack.dewAmount,
                "amountIdr" => amount_idr,
                "gateway" => "midtrans",
                "snapToken" => token,
                "status" => "pending",
                "createdAt" => Time.now_iso()
              })

              json(conn, %{
                ok: true,
                configured: true,
                gateway: "midtrans",
                orderId: order_id,
                snapToken: token,
                redirectUrl: redirect_url,
                clientKey: client_key,
                isProduction: is_production,
                amountIdr: amount_idr,
                dewAmount: pack.dewAmount
              })

            {:error, message} ->
              conn
              |> put_status(502)
              |> json(%{
                ok: false,
                configured: true,
                gateway: "midtrans",
                orderId: order_id,
                message: message
              })
          end
        end
      end
    end)
  end

  def topup_verify(conn, body) do
    with_user(conn, fn user_id, conn ->
      order_id = body["orderId"] |> to_string() |> String.trim()
      order_rec = if order_id == "", do: nil, else: Kv.get("copilot_topup_order_#{order_id}", nil)

      cond do
        order_id == "" ->
          conn |> put_status(400) |> json(%{ok: false, message: "orderId wajib disertakan"})

        not is_map(order_rec) or order_rec["userId"] != user_id ->
          conn
          |> put_status(404)
          |> json(%{ok: false, message: "Transaksi top-up tidak ditemukan."})

        true ->
          case TopupSettlement.credited(order_id) do
            nil ->
              verify_topup_payment(conn, user_id, order_id)

            credited ->
              json(conn, settlement_response(user_id, credited["dewAmount"]))
          end
      end
    end)
  end

  defp verify_topup_payment(conn, user_id, order_id) do
    payment = TopupSettlement.check_payment(order_id)

    if not (payment.configured and payment.isPaid) do
      json(conn, %{ok: false, status: "pending", message: "Pembayaran belum selesai."})
    else
      case TopupSettlement.settle(order_id, Map.get(payment, :grossAmount)) do
        result when result in [:credited, :already_settled] ->
          granted = (TopupSettlement.credited(order_id) || %{})["dewAmount"]
          json(conn, settlement_response(user_id, granted))

        :amount_mismatch ->
          conn
          |> put_status(400)
          |> json(%{
            ok: false,
            status: "amount_mismatch",
            message: "Nominal pembayaran tidak sesuai dengan order."
          })

        :db_unavailable ->
          conn
          |> put_status(503)
          |> json(%{
            ok: false,
            status: "unavailable",
            message: "Layanan saldo sedang tidak tersedia. Coba lagi."
          })

        _ ->
          conn
          |> put_status(404)
          |> json(%{ok: false, message: "Transaksi top-up tidak ditemukan."})
      end
    end
  end

  defp settlement_response(user_id, dew_granted) do
    %{
      ok: true,
      status: "settlement",
      dewGranted: dew_granted,
      state: Entitlement.build_copilot_entitlement_state(user_id)
    }
  end

  defp topup_return_url(raw_url, order_id) do
    raw_url
    |> Anticeil.Core.Net.resolve_allowed_redirect_url("/shop")
    |> Anticeil.Core.Net.append_query_param("topup_order", order_id)
  end
end
