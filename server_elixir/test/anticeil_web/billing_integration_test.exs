defmodule AnticeilWeb.BillingIntegrationTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Billing.{Dew, Tables}

  setup do
    Tables.ensure_billing_tables()

    Repo.query!(
      "TRUNCATE anticeil_user_subscriptions, anticeil_subscription_credits, anticeil_payment_methods, anticeil_billing_transactions, anticeil_gifts, anticeil_dew_daily_claims CASCADE"
    )

    :ok
  end

  test "subscription state defaults to the free plan" do
    session = sign_up("billing-free@example.com")

    response = request(:get, "/v1/billing/subscriptions", nil, session["token"])
    assert response.status == 200
    body = json_body(response)
    assert body["planId"] == "free"
    assert body["status"] == "none"
    assert body["credits"] == []
    assert body["rewardChoice"] == nil
  end

  test "paid subscription activation requires payment verification" do
    session = sign_up("billing-paid@example.com")

    rejected =
      request(:post, "/v1/billing/subscriptions", %{"planId" => "nectar_boost"}, session["token"])

    assert rejected.status == 400
    assert json_body(rejected)["error"] == "PAYMENT_VERIFICATION_REQUIRED"

    free = request(:post, "/v1/billing/subscriptions", %{"planId" => "free"}, session["token"])
    assert free.status == 200
    assert json_body(free)["planId"] == "free"
  end

  test "cancel and resume a subscription with a future period" do
    session = sign_up("billing-cancel@example.com")

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, renews_at) VALUES ($1, 'nectar_boost', 'Nectar Tier', 'active', 2, 'month', $2)|,
      [session["id"], DateTime.add(DateTime.utc_now(), 20, :day)]
    )

    loaded = request(:get, "/v1/billing/subscriptions", nil, session["token"]) |> json_body()
    assert loaded["planId"] == "nectar_boost"
    assert loaded["status"] == "active"
    assert loaded["renewsAt"] != nil

    canceled =
      request(
        :post,
        "/v1/billing/subscriptions/cancel",
        %{"immediate" => false},
        session["token"]
      )

    assert canceled.status == 200
    canceled_body = json_body(canceled)
    assert canceled_body["status"] == "canceled"
    assert canceled_body["cancelAtPeriodEnd"] == true

    resumed = request(:post, "/v1/billing/subscriptions/resume", nil, session["token"])
    assert resumed.status == 200
    assert json_body(resumed)["status"] == "active"

    immediate =
      request(:post, "/v1/billing/subscriptions/cancel", %{"immediate" => true}, session["token"])

    assert immediate.status == 200
    assert json_body(immediate)["planId"] == "free"
  end

  test "reward choice is gated and single-claim per period" do
    session = sign_up("billing-reward@example.com")

    denied =
      request(
        :post,
        "/v1/billing/subscriptions/reward-choice",
        %{"choiceId" => "extra_boost_1"},
        session["token"]
      )

    assert denied.status == 403
    assert json_body(denied)["error"] == "NECTAR_REQUIRED"

    Repo.query!(
      ~s|INSERT INTO anticeil_user_subscriptions (user_id, plan_id, plan_name, status, boost_slots, billing_cycle, renews_at) VALUES ($1, 'nectar_boost', 'Nectar Tier', 'active', 2, 'month', $2)|,
      [session["id"], DateTime.add(DateTime.utc_now(), 20, :day)]
    )

    claimed =
      request(
        :post,
        "/v1/billing/subscriptions/reward-choice",
        %{"choiceId" => "extra_boost_1"},
        session["token"]
      )

    assert claimed.status == 200
    claimed_body = json_body(claimed)
    assert claimed_body["success"] == true
    assert claimed_body["subscription"]["boostSlots"] == 3

    duplicate =
      request(
        :post,
        "/v1/billing/subscriptions/reward-choice",
        %{"choiceId" => "extra_boost_1"},
        session["token"]
      )

    assert duplicate.status == 409
  end

  test "payment methods CRUD with masked details" do
    session = sign_up("billing-pm@example.com")

    assert request(:get, "/v1/billing/payment-methods", nil, session["token"]) |> json_body() ==
             []

    created =
      request(
        :post,
        "/v1/billing/payment-methods",
        %{"type" => "e-wallet", "provider" => "GoPay", "accountNumber" => "081234567890"},
        session["token"]
      )

    assert created.status == 201
    created_body = json_body(created)
    assert created_body["isDefault"] == true
    assert created_body["last4"] == "7890"
    assert created_body["details"] =~ "GoPay"

    listed = request(:get, "/v1/billing/payment-methods", nil, session["token"]) |> json_body()
    assert length(listed) == 1

    updated =
      request(
        :patch,
        "/v1/billing/payment-methods/#{created_body["id"]}",
        %{"name" => "GoPay Utama"},
        session["token"]
      )

    assert updated.status == 200
    assert json_body(updated)["name"] == "GoPay Utama"

    deleted =
      request(:delete, "/v1/billing/payment-methods/#{created_body["id"]}", nil, session["token"])

    assert deleted.status == 200

    assert request(:get, "/v1/billing/payment-methods", nil, session["token"]) |> json_body() ==
             []
  end

  test "transaction listing maps gateway, invoice and filters" do
    session = sign_up("billing-tx@example.com")

    Repo.query!(
      """
      INSERT INTO anticeil_billing_transactions (id, user_id, plan_id, description, amount, currency, status, payment_type, gateway)
      VALUES ($1, $2, 'nectar_boost', 'Nectar monthly', 85000, 'IDR', 'settlement', 'qris', 'midtrans')
      """,
      ["trx_test_1", session["id"]]
    )

    all = request(:get, "/v1/billing/transactions", nil, session["token"]) |> json_body()
    assert [tx] = all
    assert tx["id"] == "trx_test_1"
    assert tx["invoiceNumber"] == "INV-TEST_1"
    assert tx["paymentMethod"] == "QRIS"
    assert tx["gateway"] == "Midtrans Snap Gateway"
    assert tx["category"] == "subscription"

    filtered =
      request(:get, "/v1/billing/transactions?category=boost", nil, session["token"])
      |> json_body()

    assert filtered == []

    searched =
      request(:get, "/v1/billing/transactions?search=INV-TEST", nil, session["token"])
      |> json_body()

    assert length(searched) == 1
  end

  test "dew balance credits and spends" do
    user = sign_up("billing-dew@example.com")
    user_id = user["id"]

    assert Dew.load_user_dew_balance(user_id).dew == 0

    credited = Dew.credit_paid_dew(user_id, 100)
    assert credited.paidDew == 100.0
    assert credited.dew == 100.0

    seasonal = Dew.credit_seasonal_dew(user_id, 50)
    assert seasonal.seasonalDew == 50.0
    assert seasonal.dew == 150.0

    spent = Dew.spend_shop_dew(user_id, 60)
    assert spent.ok == true
    assert spent.seasonalUsed == 50.0
    assert spent.paidUsed == 10.0
    assert spent.balance.paidDew == 90.0
    assert spent.balance.seasonalDew == 0.0

    too_much = Dew.spend_shop_dew(user_id, 1000)
    assert too_much.ok == false
  end

  test "daily Dew claim is idempotent and fills water Dew only" do
    session = sign_up("billing-daily-dew@example.com")
    Repo.query!("DELETE FROM anticeil_dew_daily_claims WHERE user_id = $1", [session["id"]])

    before = Dew.load_user_dew_balance(session["id"])

    first = request(:post, "/v1/billing/dew/daily-claim", %{}, session["token"])
    assert first.status == 200
    first_body = json_body(first)
    assert first_body["claimed"] == true
    assert first_body["amount"] == Dew.daily_claim_amount()
    assert first_body["waterDew"] == before.waterDew + Dew.daily_claim_amount()
    assert first_body["honeyDew"] == before.honeyDew

    second = request(:post, "/v1/billing/dew/daily-claim", %{}, session["token"])
    assert second.status == 200
    second_body = json_body(second)
    assert second_body["claimed"] == false
    assert second_body["waterDew"] == first_body["waterDew"]
  end


  test "internal Dew spend uses water first then honey" do
    session = sign_up("billing-dew-spend@example.com")
    user_id = session["id"]

    previous = System.get_env("AP_INTERNAL_SERVICE_TOKEN")
    System.put_env("AP_INTERNAL_SERVICE_TOKEN", "service-token-test")

    on_exit(fn ->
      if previous,
        do: System.put_env("AP_INTERNAL_SERVICE_TOKEN", previous),
        else: System.delete_env("AP_INTERNAL_SERVICE_TOKEN")
    end)

    season = Dew.get_current_dew_season()

    Anticeil.Core.Kv.set("community_shop_balance_#{user_id}", %{
      "paidDew" => 10,
      "seasonalDew" => 5,
      "seasonKey" => season.seasonKey,
      "seasonLabel" => season.seasonLabel,
      "seasonEndsAt" => season.seasonEndsAt,
      "currencyCode" => "IDR",
      "dew" => 15,
      "orbs" => 15
    })

    unauthorized = request(:post, "/v1/billing/dew/spend", %{"userId" => user_id, "amount" => 3})
    assert unauthorized.status == 401

    spent =
      conn(:post, "/v1/billing/dew/spend", Jason.encode!(%{"userId" => user_id, "amount" => 7}))
      |> put_req_header("content-type", "application/json")
      |> put_req_header("x-service-token", "service-token-test")
      |> AnticeilWeb.Endpoint.call([])

    assert spent.status == 200
    body = json_body(spent)
    assert body["waterUsed"] == 5
    assert body["honeyUsed"] == 2
    assert body["waterDew"] == 0
    assert body["honeyDew"] == 8
  end

end
