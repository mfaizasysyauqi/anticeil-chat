defmodule AnticeilChatApiWeb.BillingGatewayIntegrationTest do
  use AnticeilChatApi.DbCase, async: false

  @moduletag :db

  alias AnticeilChatApi.Features.Billing.Tables

  setup do
    Tables.ensure_billing_tables()

    Repo.query!(
      "TRUNCATE anticeil_user_subscriptions, anticeil_subscription_credits, anticeil_payment_methods, anticeil_billing_transactions, anticeil_gifts CASCADE"
    )

    :ok
  end

  test "gift redemption activates a plan and is single use" do
    sender = sign_up("gift-sender@example.com")
    receiver = sign_up("gift-receiver@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed)
      VALUES ($1, $2, $3, $4, $5, $6, FALSE)
      """,
      [
        "gift-1",
        sender["id"],
        "NECTAR-AAAA-BBBB",
        "nectar_basic",
        "Hadiah Pollen",
        "AC-GFT-POL-1"
      ]
    )

    redeemed =
      request(
        :post,
        "/v1/billing/gifts/redeem",
        %{"code" => "  nectar-aaaa-bbbb  "},
        receiver["token"]
      )

    assert redeemed.status == 200
    body = json_body(redeemed)
    assert body["success"] == true
    assert body["dewGranted"] == 50
    assert body["gift"]["redeemed"] == true

    subscription =
      request(:get, "/v1/billing/subscriptions", nil, receiver["token"]) |> json_body()

    assert subscription["planId"] == "nectar_basic"

    again =
      request(
        :post,
        "/v1/billing/gifts/redeem",
        %{"code" => "NECTAR-AAAA-BBBB"},
        receiver["token"]
      )

    assert again.status == 400

    unknown =
      request(:post, "/v1/billing/gifts/redeem", %{"code" => "NOPE-NOPE-NOPE"}, receiver["token"])

    assert unknown.status == 404

    listed = request(:get, "/v1/billing/gifts", nil, receiver["token"]) |> json_body()
    assert length(listed["gifts"]) == 1
    assert listed["gifts"] |> hd() |> Map.fetch!("redeemed") == true
  end

  test "gift of colony boost adds boost slots" do
    sender = sign_up("boost-sender@example.com")
    receiver = sign_up("boost-receiver@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_gifts (id, sender_user_id, code, type, title, order_id, redeemed)
      VALUES ($1, $2, $3, $4, $5, $6, FALSE)
      """,
      [
        "gift-boost",
        sender["id"],
        "BOOST-CCCC-DDDD",
        "boost_1m",
        "Hadiah 2x Colony Boost",
        "AC-GFT-BST-1"
      ]
    )

    response =
      request(
        :post,
        "/v1/billing/gifts/redeem",
        %{"code" => "BOOST-CCCC-DDDD"},
        receiver["token"]
      )

    assert response.status == 200
    assert json_body(response)["success"] == true

    subscription =
      request(:get, "/v1/billing/subscriptions", nil, receiver["token"]) |> json_body()

    assert subscription["boostSlots"] == 2
  end

  test "midtrans webhook verifies signature and fulfills the order" do
    session = sign_up("midtrans-webhook@example.com")
    order_id = "AC-SUB-NEC-#{System.unique_integer([:positive])}"
    server_key = "midtrans-server-key-test"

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

    payload = %{
      "order_id" => order_id,
      "status_code" => "200",
      "gross_amount" => "85000.00",
      "signature_key" => signature,
      "transaction_status" => "settlement",
      "payment_type" => "qris"
    }

    response = request(:post, "/v1/billing/midtrans-notification", payload)
    assert response.status == 200
    assert json_body(response)["status"] == "ok"

    [[status]] =
      Repo.query!("SELECT status FROM anticeil_billing_transactions WHERE id = $1", [order_id]).rows

    assert status == "settlement"

    subscription =
      request(:get, "/v1/billing/subscriptions", nil, session["token"]) |> json_body()

    assert subscription["planId"] == "nectar_boost"
    assert subscription["status"] == "active"

    invalid =
      request(:post, "/v1/billing/midtrans-webhook", %{
        payload
        | "signature_key" => String.duplicate("0", 128)
      })

    assert invalid.status == 401
  end

  test "mayar webhook verifies token and fulfills the order" do
    session = sign_up("mayar-webhook@example.com")
    order_id = "AC-SUB-NEC-#{System.unique_integer([:positive])}"
    payment_id = "pay_#{System.unique_integer([:positive])}"
    token = "mayar-token-test"

    previous = System.get_env("MAYAR_WEBHOOK_TOKEN")
    System.put_env("MAYAR_WEBHOOK_TOKEN", token)

    on_exit(fn ->
      if previous,
        do: System.put_env("MAYAR_WEBHOOK_TOKEN", previous),
        else: System.delete_env("MAYAR_WEBHOOK_TOKEN")
    end)

    Repo.query!(
      """
      INSERT INTO anticeil_billing_transactions (id, user_id, plan_id, description, amount, status)
      VALUES ($1, $2, 'nectar_boost', 'Nectar monthly', 85000, 'pending')
      """,
      [order_id, session["id"]]
    )

    AnticeilChatApi.Core.Kv.set("mayar_payment_#{payment_id}", %{"orderId" => order_id})

    AnticeilChatApi.Core.Kv.set("mayar_order_#{order_id}", %{
      "currentUserId" => session["id"],
      "planId" => "nectar_boost",
      "grossAmount" => 85000
    })

    payload = %{
      "event" => "payment.received",
      "data" => %{"id" => payment_id, "status" => "paid", "amount" => 85000}
    }

    unauthorized = request(:post, "/v1/billing/mayar-webhook", payload)
    assert unauthorized.status == 401

    authorized =
      conn(:post, "/v1/billing/mayar-webhook", Jason.encode!(payload))
      |> put_req_header("content-type", "application/json")
      |> put_req_header("x-callback-token", token)
      |> AnticeilChatApiWeb.Endpoint.call([])

    assert authorized.status == 200
    assert json_body(authorized)["matched"] == true

    subscription =
      request(:get, "/v1/billing/subscriptions", nil, session["token"]) |> json_body()

    assert subscription["planId"] == "nectar_boost"
    assert subscription["status"] == "active"
  end

  test "checkout endpoints report missing configuration" do
    unauthenticated =
      request(:post, "/v1/billing/midtrans-token", %{"plan" => "nectar_boost", "cycle" => "month"})

    assert unauthenticated.status == 401
    assert json_body(unauthenticated)["error"] == "AUTHENTICATION_REQUIRED"

    session = sign_up("checkout-config@example.com")

    midtrans =
      request(
        :post,
        "/v1/billing/midtrans-token",
        %{"plan" => "nectar_boost", "cycle" => "month"},
        session["token"]
      )

    assert midtrans.status == 503
    assert json_body(midtrans)["error"] == "MIDTRANS_NOT_CONFIGURED"

    mayar =
      request(:post, "/v1/billing/mayar-checkout", %{"plan" => "nectar_boost"}, session["token"])

    assert mayar.status == 200
    assert json_body(mayar)["configured"] == false
  end
end
