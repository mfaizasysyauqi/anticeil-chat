defmodule AnticeilWeb.AutomodStrikesTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Community.AutomodStrikes
  alias Anticeil.Features.Community.Engine.ModerationActions.Timeouts
  alias Anticeil.Features.Community.Moderation.Members

  test "records strikes and trips on the threshold" do
    now = 1_000_000

    {strikes, :recorded} = AutomodStrikes.record(%{}, "hub_1", "u_1", now)
    {strikes, :recorded} = AutomodStrikes.record(strikes, "hub_1", "u_1", now + 1000)
    {strikes, :timeout} = AutomodStrikes.record(strikes, "hub_1", "u_1", now + 2000)

    assert strikes == %{}
  end

  test "ignores strikes outside the window" do
    now = 1_000_000
    old = now - AutomodStrikes.window_ms() - 1

    {strikes, :recorded} = AutomodStrikes.record(%{}, "hub_2", "u_2", old)
    {strikes, :recorded} = AutomodStrikes.record(strikes, "hub_2", "u_2", now)
    {strikes, :recorded} = AutomodStrikes.record(strikes, "hub_2", "u_2", now)

    assert length(strikes[{"hub_2", "u_2"}]) == 2
  end

  test "prunes expired strike entries" do
    now = 1_000_000
    strikes = %{{"hub_3", "u_3"} => [now - AutomodStrikes.window_ms() - 1]}

    assert AutomodStrikes.prune(strikes, now) == %{}
  end

  test "applies a system timeout that blocks the member" do
    hub_id = "hub_strike_#{System.unique_integer([:positive])}"
    user_id = "user_strike_#{System.unique_integer([:positive])}"

    assert Timeouts.apply_system_timeout(hub_id, user_id, 600, "tes") != nil
    assert %{"reason" => "tes"} = Members.get_active_member_timeout(hub_id, user_id)
  end

  test "automod incidents escalate to an automatic timeout" do
    hub_id = "hub_auto_#{System.unique_integer([:positive])}"
    user_id = "user_auto_#{System.unique_integer([:positive])}"

    for _ <- 1..3 do
      EventBus.publish("automod:incident", %{
        "hubId" => hub_id,
        "senderId" => user_id,
        "rule" => "test",
        "action" => "AUTOMOD_BLOCK"
      })
    end

    timeout =
      Enum.find_value(1..40, fn _ ->
        case Members.get_active_member_timeout(hub_id, user_id) do
          nil ->
            Process.sleep(50)
            nil

          value ->
            value
        end
      end)

    assert timeout
  end
end
