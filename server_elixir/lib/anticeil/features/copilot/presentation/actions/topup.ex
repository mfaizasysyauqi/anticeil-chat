defmodule Anticeil.Features.Copilot.Presentation.Actions.Topup do
  use AnticeilWeb, :controller

  import Anticeil.Features.Copilot.Presentation.Actions.Support

  alias Anticeil.Core.{Kv, Net, Time, Users}
  alias Anticeil.Features.Billing.Mayar
  alias Anticeil.Features.Copilot.{Entitlement, Types, Wallet}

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

        if not Mayar.is_configured() do
          json(conn, %{
            ok: false,
            configured: false,
            gateway: "mayar",
            orderId: order_id,
            message: "Mayar gateway belum dikonfigurasi."
          })
        else
          redirect_url =
            Net.resolve_allowed_redirect_url(
              body["redirectUrl"],
              "/?copilotTopupOrder=#{URI.encode_www_form(order_id)}"
            )

          link =
            Mayar.create_payment_link(%{
              name: user_name,
              email: user_email,
              amount: amount_idr,
              redirectUrl: redirect_url,
              description: "#{pack.name} (#{order_id})"
            })

          Kv.set("copilot_topup_order_#{order_id}", %{
            "orderId" => order_id,
            "userId" => user_id,
            "packId" => pack.id,
            "dewAmount" => pack.dewAmount,
            "amountIdr" => amount_idr,
            "gateway" => "mayar",
            "paymentId" => link.id,
            "status" => "pending",
            "createdAt" => Time.now_iso()
          })

          json(conn, %{
            ok: true,
            configured: true,
            gateway: "mayar",
            orderId: order_id,
            paymentId: link.id,
            paymentUrl: link.link,
            amountIdr: amount_idr,
            dewAmount: pack.dewAmount
          })
        end
      end
    end)
  end

  def topup_verify(conn, body) do
    with_user(conn, fn user_id, conn ->
      order_id = body["orderId"] |> to_string() |> String.trim()

      if order_id == "" do
        conn |> put_status(400) |> json(%{ok: false, message: "orderId wajib disertakan"})
      else
        order_rec = Kv.get("copilot_topup_order_#{order_id}", nil)

        if not is_map(order_rec) or order_rec["userId"] != user_id do
          conn
          |> put_status(404)
          |> json(%{ok: false, message: "Transaksi top-up tidak ditemukan."})
        else
          credited = Kv.get("copilot_topup_credited_#{order_id}", nil)

          if is_map(credited) do
            state = Entitlement.build_copilot_entitlement_state(user_id)

            json(conn, %{
              ok: true,
              status: "settlement",
              dewGranted: credited["dewAmount"],
              state: state
            })
          else
            payment_id = body["paymentId"] || order_rec["paymentId"]

            is_paid =
              if payment_id not in [nil, ""] and Mayar.is_configured() do
                Mayar.get_payment_status(payment_id).isPaid
              else
                false
              end

            if not is_paid do
              json(conn, %{ok: false, status: "pending", message: "Pembayaran belum selesai."})
            else
              Wallet.credit_copilot_dew_seconds(user_id, to_number(order_rec["dewAmount"], 0))

              Kv.set("copilot_topup_credited_#{order_id}", %{
                "dewAmount" => to_number(order_rec["dewAmount"], 0),
                "creditedAt" => Time.now_iso()
              })

              state = Entitlement.build_copilot_entitlement_state(user_id)

              json(conn, %{
                ok: true,
                status: "settlement",
                dewGranted: to_number(order_rec["dewAmount"], 0),
                state: state
              })
            end
          end
        end
      end
    end)
  end
end
