defmodule Anticeil.Features.Copilot.Data.TopupSettlement do
  @moduledoc """
  Penyelesaian order top-up Dew yang idempoten. Dipakai verifikasi klien dan
  webhook Midtrans, jadi kredit hanya masuk sekali berapa pun pemanggilnya.
  """

  alias Anticeil.Core.{Db, Kv, SecretStore, Time}
  alias Anticeil.Features.Copilot.Wallet

  @order_prefix "copilot_topup_order_"
  @credit_prefix "copilot_topup_credited_"

  def settle(order_id, paid_amount \\ nil) do
    order_id = to_string(order_id || "")
    order = Kv.get(@order_prefix <> order_id, nil)
    expected = if is_map(order), do: to_amount(order["amountIdr"]), else: 0
    paid = to_amount(paid_amount)

    cond do
      order_id == "" or not is_map(order) ->
        :order_not_found

      order["userId"] in [nil, ""] or to_amount(order["dewAmount"]) <= 0 ->
        :order_not_found

      expected > 0 and paid > 0 and round(paid) < round(expected) ->
        :amount_mismatch

      true ->
        settle_in_transaction(order_id, order)
    end
  end

  defp settle_in_transaction(order_id, order) do
    case Anticeil.Repo.transaction(fn ->
           case claim(order_id, order) do
             :claimed ->
               Wallet.credit_copilot_dew_seconds(order["userId"], to_amount(order["dewAmount"]))
               :credited

             :already_claimed ->
               :already_settled

             :unavailable ->
               Anticeil.Repo.rollback(:db_unavailable)
           end
         end) do
      {:ok, result} -> result
      {:error, reason} -> reason
    end
  end

  def credited(order_id) do
    case Kv.get(@credit_prefix <> to_string(order_id || ""), nil) do
      credited when is_map(credited) -> credited
      _ -> nil
    end
  end

  def check_payment(order_id) do
    order = Kv.get(@order_prefix <> to_string(order_id || ""), nil)
    snap_token = if is_map(order), do: order["snapToken"], else: nil

    if is_binary(snap_token) and String.trim(snap_token) != "" do
      Anticeil.Features.Billing.Midtrans.check_snap_transaction_status(snap_token)
    else
      Anticeil.Features.Billing.Gateway.check_midtrans_order_status(order_id)
    end
  end

  defp claim(order_id, order) do
    key = @credit_prefix <> order_id

    value =
      Jason.encode!(
        SecretStore.encode_for_storage(key, %{
          "dewAmount" => to_amount(order["dewAmount"]),
          "creditedAt" => Time.now_iso()
        })
      )

    case Db.query(
           "INSERT INTO anticeil_key_value (key, value, updated_at) VALUES ($1, $2, NOW()) ON CONFLICT (key) DO NOTHING RETURNING key",
           [key, value]
         ) do
      {:ok, [_ | _]} -> :claimed
      {:ok, _} -> :already_claimed
      _ -> :unavailable
    end
  end

  defp to_amount(value) when is_number(value), do: value

  defp to_amount(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_amount(_), do: 0
end
