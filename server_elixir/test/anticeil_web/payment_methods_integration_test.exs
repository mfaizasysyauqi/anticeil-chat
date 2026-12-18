defmodule AnticeilWeb.PaymentMethodsIntegrationTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Billing.Tables

  setup do
    Tables.ensure_billing_tables()

    Repo.query!(
      "TRUNCATE anticeil_user_subscriptions, anticeil_subscription_credits, anticeil_payment_methods, anticeil_billing_transactions, anticeil_gifts CASCADE"
    )

    :ok
  end

  test "payment method CRUD and Midtrans saved card capture" do
    session = sign_up("pm-owner@example.com")
    token = session["token"]

    created =
      request(
        :post,
        "/v1/billing/payment-methods",
        %{
          "type" => "e-wallet",
          "provider" => "GoPay",
          "accountNumber" => "081234567890",
          "name" => "GoPay Utama",
          "isDefault" => true
        },
        token
      )

    assert created.status == 201
    method = json_body(created)
    assert method["provider"] == "GoPay"
    assert method["isDefault"] == true
    assert method["savedCard"] == false
    assert method["details"] =~ "0812"

    card =
      request(
        :post,
        "/v1/billing/payment-methods",
        %{"type" => "card", "provider" => "Visa", "accountNumber" => "4242"},
        token
      )

    assert card.status == 400
    assert json_body(card)["success"] == false

    order_id = "AC-SUB-NEC-#{System.unique_integer([:positive])}"
    server_key = "SB-Mid-server-test123"
    previous = System.get_env("AP_MIDTRANS_SERVER_KEY")
    System.put_env("AP_MIDTRANS_SERVER_KEY", server_key)

    on_exit(fn ->
      if previous,
        do: System.put_env("AP_MIDTRANS_SERVER_KEY", previous),
        else: System.delete_env("AP_MIDTRANS_SERVER_KEY")
    end)

    Repo.query!(
      """
      INSERT INTO anticeil_billing_transactions (id, user_id, plan_id, description, amount, status)
      VALUES ($1, $2, 'nectar_boost', 'Nectar monthly', 85000, 'pending')
      """,
      [order_id, session["id"]]
    )

    signature =
      :crypto.hash(:sha512, "#{order_id}20085000.00#{server_key}")
      |> Base.encode16(case: :lower)

    notification =
      request(:post, "/v1/billing/midtrans-notification", %{
        "order_id" => order_id,
        "status_code" => "200",
        "gross_amount" => "85000.00",
        "signature_key" => signature,
        "transaction_status" => "settlement",
        "payment_type" => "credit_card",
        "masked_card" => "48111111-1114",
        "saved_token_id" => "481111xDUgxnnredRMAXuklkvAON1114",
        "saved_token_id_expired_at" => "2030-12-31 07:00:00"
      })

    assert notification.status == 200
    assert json_body(notification)["status"] == "ok"

    listed = request(:get, "/v1/billing/payment-methods", nil, token) |> json_body()
    card_items = Enum.filter(listed, &(&1["type"] == "card"))
    assert length(card_items) == 1
    saved = hd(card_items)
    assert saved["savedCard"] == true
    assert saved["details"] == "48111111-1114"
    assert saved["maskedCard"] == "48111111-1114"
    assert saved["last4"] == "1114"
    refute Map.has_key?(saved, "midtrans_token_id")
    refute Map.has_key?(saved, "midtransTokenId")

    updated =
      request(:patch, "/v1/billing/payment-methods/#{method["id"]}", %{"isDefault" => true}, token)

    assert updated.status == 200
    assert json_body(updated)["isDefault"] == true

    same_card_again =
      request(:post, "/v1/billing/midtrans-notification", %{
        "order_id" => order_id,
        "status_code" => "200",
        "gross_amount" => "85000.00",
        "signature_key" => signature,
        "transaction_status" => "settlement",
        "payment_type" => "credit_card",
        "masked_card" => "48111111-1114",
        "saved_token_id" => "481111xDUgxnnredRMAXuklkvAON1114",
        "saved_token_id_expired_at" => "2030-12-31 07:00:00"
      })

    assert same_card_again.status == 200

    after_repeat = request(:get, "/v1/billing/payment-methods", nil, token) |> json_body()
    assert length(Enum.filter(after_repeat, &(&1["type"] == "card"))) == 1

    deleted = request(:delete, "/v1/billing/payment-methods/#{saved["id"]}", nil, token)
    assert deleted.status == 200

    remaining = request(:get, "/v1/billing/payment-methods", nil, token) |> json_body()
    assert Enum.all?(remaining, &(&1["type"] != "card"))
    assert length(remaining) == 1
  end
end
