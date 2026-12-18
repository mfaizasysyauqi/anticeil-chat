defmodule Anticeil.Features.Billing.Midtrans do
  @moduledoc """
  Klien Midtrans Snap: pembuatan transaksi, verifikasi signature notifikasi,
  dan pengecekan status order. Satu-satunya tempat yang berbicara ke Midtrans.
  """

  alias Anticeil.Features.Billing.Gateway

  @receive_timeout 20_000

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
      } = attrs) do
    %{
      serverKey: server_key,
      clientKey: client_key,
      isProduction: is_production
    } = Gateway.get_midtrans_config()

    cond do
      server_key == "" ->
        {:error, "Midtrans belum dikonfigurasi di server."}

      not is_number(gross_amount) or gross_amount <= 0 ->
        {:error, "Nominal pembayaran tidak valid."}

      true ->
        auth = Base.encode64("#{server_key}:")

        endpoint =
          if is_production,
            do: "https://app.midtrans.com/snap/v1/transactions",
            else: "https://app.sandbox.midtrans.com/snap/v1/transactions"

        payload =
          %{
            transaction_details: %{order_id: order_id, gross_amount: gross_amount},
            customer_details: %{first_name: user_name, email: user_email},
            item_details: [
              %{id: plan_id, price: gross_amount, quantity: 1, name: item_name}
            ],
            callbacks: %{finish: finish_url(attrs[:finishUrl])},
            credit_card: %{secure: true, save_card: true}
          }
          |> put_user_id(attrs[:userId])
          |> put_enabled_payments(attrs[:enabledPayments])

        response = post_snap(endpoint, auth, payload)

        response =
          case response do
            {:ok, %{status: status, body: data}} when status >= 400 ->
              retry_payload = drop_rejected_options(payload, data)

              if retry_payload == payload,
                do: response,
                else: post_snap(endpoint, auth, retry_payload)

            _ ->
              response
          end

        case response do
          {:ok, %{status: status, body: data}} when status < 400 and is_map(data) ->
            snap_result(data, order_id, client_key, is_production)

          {:ok, %{status: status, body: data}} ->
            {:error, http_error_message(status, data)}

          {:error, error} ->
            {:error, connection_error_message(error)}
        end
    end
  end

  defp post_snap(endpoint, auth, payload) do
    Req.post(
      endpoint,
      [
        json: payload,
        headers: [{"accept", "application/json"}, {"authorization", "Basic #{auth}"}],
        retry: false,
        receive_timeout: @receive_timeout
      ] ++ http_options()
    )
  end

  defp put_user_id(payload, user_id) do
    case to_string(user_id || "") |> String.trim() do
      "" -> payload
      id -> Map.put(payload, :user_id, String.slice(id, 0, 50))
    end
  end

  defp put_enabled_payments(payload, codes) when is_list(codes) and codes != [] do
    Map.put(payload, :enabled_payments, codes)
  end

  defp put_enabled_payments(payload, _codes), do: payload

  defp drop_rejected_options(payload, data) do
    message =
      [first_error_message(data), is_map(data) && data["status_message"]]
      |> Enum.filter(&is_binary/1)
      |> Enum.join(" ")
      |> String.downcase()

    cond do
      Map.has_key?(payload, :enabled_payments) and String.contains?(message, "enabled_payments") ->
        Map.delete(payload, :enabled_payments)

      get_in(payload, [:credit_card, :save_card]) == true and
          String.contains?(message, "save_card") ->
        Map.put(payload, :credit_card, %{secure: true})

      true ->
        payload
    end
  end

  def check_snap_transaction_status(token) do
    %{serverKey: server_key, isProduction: is_production} = Gateway.get_midtrans_config()
    auth = Base.encode64("#{server_key}:")

    endpoint =
      if is_production,
        do: "https://app.midtrans.com/snap/v1/transactions/#{URI.encode_www_form(token)}/status",
        else: "https://app.sandbox.midtrans.com/snap/v1/transactions/#{URI.encode_www_form(token)}/status"

    case Req.get(endpoint,
           [
             headers: [{"accept", "application/json"}, {"authorization", "Basic #{auth}"}],
             retry: false,
             receive_timeout: @receive_timeout
           ] ++ http_options()
         ) do
      {:ok, %{body: data}} when is_map(data) ->
        tx_status =
          String.downcase(to_string(data["transaction_status"] || ""))

        fraud_status = String.downcase(to_string(data["fraud_status"] || ""))

        %{
          configured: true,
          txStatus: tx_status,
          isPaid:
            tx_status == "settlement" or (tx_status == "capture" and fraud_status == "accept"),
          isFailed: tx_status in ["expire", "cancel", "deny", "failure"],
          paymentType: data["payment_type"] || "midtrans",
          grossAmount: data["gross_amount"] || nil,
          statusMessage: data["status_message"],
          savedTokenId: data["saved_token_id"],
          savedTokenExpiresAt: data["saved_token_id_expired_at"],
          maskedCard: data["masked_card"]
        }

      _ ->
        %{
          configured: true,
          txStatus: "",
          isPaid: false,
          isFailed: false,
          paymentType: "midtrans",
          grossAmount: nil,
          statusMessage: nil,
          savedTokenId: nil,
          savedTokenExpiresAt: nil,
          maskedCard: nil
        }
    end
  end

  def verify_notification_signature(body) do
    order_id = to_string(body["order_id"] || "")
    incoming = body["signature_key"] |> to_string() |> String.trim() |> String.downcase()

    if order_id == "" or incoming == "" do
      false
    else
      payload = "#{order_id}#{body["status_code"] || ""}#{body["gross_amount"] || ""}"

      Enum.any?(Gateway.midtrans_server_key_candidates(), fn server_key ->
        expected =
          :crypto.hash(:sha512, payload <> server_key)
          |> Base.encode16(case: :lower)

        byte_size(expected) == byte_size(incoming) and :crypto.hash_equals(expected, incoming)
      end)
    end
  end

  defp finish_url(raw_url) do
    Anticeil.Core.Net.resolve_allowed_redirect_url(raw_url, "/antapps")
  end

  defp http_options do
    Application.get_env(:anticeil_chat_api, :midtrans_http_options, [])
  end

  defp snap_result(data, order_id, client_key, is_production) do
    if data["token"] in [nil, ""] do
      {:error, first_error_message(data) || "Gagal membuat token pembayaran Midtrans"}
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
  end

  defp http_error_message(status, data) do
    detail =
      first_error_message(data) ||
        (is_map(data) && data["status_message"]) ||
        "Tanpa detail dari Midtrans."

    case status do
      401 ->
        "Midtrans menolak kredensial (HTTP 401). Server key tidak cocok dengan mode sandbox/production yang dipakai. #{detail}"

      402 ->
        "Akun Midtrans belum mengaktifkan Snap (HTTP 402). #{detail}"

      429 ->
        "Midtrans membatasi permintaan (HTTP 429). Coba lagi beberapa saat. #{detail}"

      _ ->
        "Midtrans mengembalikan HTTP #{status}: #{detail}"
    end
  end

  defp first_error_message(data) do
    if is_map(data) and is_list(data["error_messages"]) do
      List.first(data["error_messages"])
    end
  end

  defp connection_error_message(%{reason: reason}) when is_atom(reason) do
    "Gagal menghubungi Midtrans (#{reason}). Periksa koneksi keluar server."
  end

  defp connection_error_message(error) do
    if is_exception(error) do
      "Gagal menghubungi Midtrans: #{Exception.message(error)}"
    else
      "Gagal menghubungi Midtrans."
    end
  end
end
