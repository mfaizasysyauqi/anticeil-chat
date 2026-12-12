defmodule Anticeil.Features.Billing.BillingCleanArchitectureTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Billing.Data.Repositories.BillingRepository
  alias Anticeil.Features.Billing.Domain.Entities.Subscription
  alias Anticeil.Features.Billing.Domain.UseCases.GetSubscriptionOverview

  test "subscription entity maps round trip and detects paid plans" do
    entity =
      Subscription.new(%{
        "planId" => "nectar_boost",
        "planName" => "Nectar Tier",
        "status" => "active",
        "boostSlots" => "2",
        "cancelAtPeriodEnd" => true
      })

    assert entity.plan_id == "nectar_boost"
    assert entity.boost_slots == 2
    assert entity.cancel_at_period_end == true
    assert Subscription.paid?(entity) == true

    map = Subscription.to_map(entity)
    assert map["planId"] == "nectar_boost"
    assert map["boostSlots"] == 2

    assert Subscription.paid?(Subscription.new(nil)) == false
  end

  test "subscription overview usecase returns standard tuple" do
    user = sign_up("billing-ca@example.com")

    assert {:ok, overview} = GetSubscriptionOverview.execute(user["id"])
    assert overview.plan == "free"
    assert %Subscription{plan_id: "free"} = overview.subscription
    assert is_map(overview.dewBalance)
  end

  test "billing data repository implements the behaviour" do
    user = sign_up("billing-ca-repo@example.com")

    assert BillingRepository.get_effective_plan(user["id"]) == "free"
    assert is_map(BillingRepository.load_subscription(user["id"]))
    assert is_map(BillingRepository.load_dew_balance(user["id"]))

    assert :ok =
             BillingRepository.persist_subscription(user["id"], %{
               "planId" => "nectar_basic",
               "planName" => "Pollen Tier",
               "status" => "active",
               "boostSlots" => 0,
               "billingCycle" => "month",
               "cancelAtPeriodEnd" => false,
               "renewsAt" => DateTime.utc_now() |> DateTime.add(30, :day) |> DateTime.to_iso8601()
             })
  end
end
