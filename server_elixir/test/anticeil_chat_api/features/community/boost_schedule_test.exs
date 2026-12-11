defmodule AnticeilChatApi.Features.Community.Boost.ScheduleTest do
  use ExUnit.Case, async: true

  alias AnticeilChatApi.Features.Community.Boost.Schedule

  test "computes boost tiers at the documented thresholds" do
    assert Schedule.compute_boost_tier(0) == 0
    assert Schedule.compute_boost_tier(1) == 0
    assert Schedule.compute_boost_tier(2) == 1
    assert Schedule.compute_boost_tier(6) == 1
    assert Schedule.compute_boost_tier(7) == 2
    assert Schedule.compute_boost_tier(13) == 2
    assert Schedule.compute_boost_tier(14) == 3
    assert Schedule.compute_boost_tier(99) == 3
  end

  test "adds calendar months clamping the day" do
    assert Schedule.add_calendar_months_utc(~U[2026-01-31 10:00:00Z], 1) ==
             ~U[2026-02-28 10:00:00Z]

    assert Schedule.add_calendar_months_utc(~U[2026-12-15 00:00:00Z], 1) ==
             ~U[2027-01-15 00:00:00Z]
  end

  test "evaluates active and expired boost records" do
    now = ~U[2026-06-15 00:00:00Z]

    records = [
      %{
        id: "a",
        hubId: "h",
        userId: "u",
        boostCount: 2,
        startedAt: "2026-06-01T00:00:00.000Z",
        expiresAt: "2026-07-01T00:00:00.000Z",
        status: "active",
        source: "manual",
        expiredAt: nil
      },
      %{
        id: "b",
        hubId: "h",
        userId: "u",
        boostCount: 1,
        startedAt: "2026-05-01T00:00:00.000Z",
        expiresAt: "2026-06-01T00:00:00.000Z",
        status: "active",
        source: "manual",
        expiredAt: nil
      }
    ]

    result = Schedule.evaluate_boost_reset(records, now)
    assert result.activeBoostsCount == 2
    assert result.activeBoostTier == 1
    assert length(result.newlyExpiredRecords) == 1
    assert result.nextResetAt == "2026-07-01T00:00:00.000Z"
  end
end
