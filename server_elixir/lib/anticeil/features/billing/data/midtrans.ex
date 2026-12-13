defmodule Anticeil.Features.Billing.Midtrans do
  @moduledoc """
  Klien Midtrans Snap: pembuatan transaksi, verifikasi signature notifikasi,
  dan pengecekan status order. Satu-satunya tempat yang berbicara ke Midtrans.
  """

  alias Anticeil.Features.Billing.Gateway

  def is_configured do
    Gateway.get_midtrans_config().serverKey != ""
  end

  def create_snap_transaction(%{
        orderId: order_id,
        grossAmount: gross_amount,
        itemName: item_name,
        planId: plan_id,
        userName: user_name,
        userEmail: user_email
      }) do
    %{
      serverKey: server_key,
      clientKey: client_key,
      isProduction: is_production
    } = Gateway.get_midtrans_config()

    if server_key == "" do
      {:error, "Midtrans belum dikonfigurasi di server."}
    else
      auth = Base.encode64("#{server_key}:")

      endpoint =
        if is_production,
          do: "https://app.midtrans.com/snap/v1/transactions",
          else: "https://app.sandbox.midtrans.com/snap/v1/transactions"

      response =
        Req.post(endpoint,
          json: %{
            transaction_details: %{order_id: order_id, gross_amount: gross_amount},
            customer_details: %{first_name: user_name, email: user_email},
            item_details: [
              %{id: plan_id, price: gross_amount, quantity: 1, name: item_name}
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

            {:error, error}
          else
            {:ok,
             %{
               orderId: order_id,
               snapToken: data["token"],
               redirectUrl: data["redirect_url"],
               clientKey: client_key,
               isProduction: is_production
             }}
          end

        {:ok, %{body: data}} ->
          error =
            (is_map(data) && is_list(data["error_messages"]) &&
               List.first(data["error_messages"])) ||
              "Gagal membuat token pembayaran Midtrans"

          {:error, error}

        _ ->
          {:error, "Gagal menghubungi Midtrans"}
      end
    end
  end

  def verify_notification_signature(body) do
    %{serverKey: server_key} = Gateway.get_midtrans_config()

    order_id = to_string(body["order_id"] || "")
    incoming = body["signature_key"] |> to_string() |> String.trim() |> String.downcase()

    if server_key == "" or order_id == "" or incoming == "" do
      false
    else
      expected =
        :crypto.hash(
          :sha512,
          "#{order_id}#{body["status_code"] || ""}#{body["gross_amount"] || ""}#{server_key}"
        )
        |> Base.encode16(case: :lower)

      byte_size(expected) == byte_size(incoming) and :crypto.hash_equals(expected, incoming)
    end
  end
end
