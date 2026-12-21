defmodule Anticeil.Features.Community.Runtime.LiveActivityTest do
  use ExUnit.Case, async: false

  alias Anticeil.Core.{Kv, Time}
  alias Anticeil.Features.Community.Runtime.LiveActivity

  setup do
    user_id = "live_activity_test_#{System.unique_integer([:positive])}"
    on_exit(fn -> LiveActivity.clear(user_id) end)
    %{user_id: user_id}
  end

  test "keeps startedAt while the same app refreshes", %{user_id: user_id} do
    first = LiveActivity.put(user_id, %{"appId" => "interview-copilot", "title" => "Interview Copilot"})

    second =
      LiveActivity.put(user_id, %{"appId" => "interview-copilot", "title" => "Interview Copilot"})

    assert first["startedAt"] == second["startedAt"]
    assert second["updatedAt"] != nil
  end

  test "drops activities older than the ttl", %{user_id: user_id} do
    Kv.set("community_user_activity_#{user_id}", %{
      "appId" => "interview-copilot",
      "title" => "Interview Copilot",
      "updatedAt" => Time.to_js_iso(DateTime.add(DateTime.utc_now(), -10, :minute))
    })

    assert LiveActivity.get(user_id) == nil
  end

  test "clears only the matching app", %{user_id: user_id} do
    LiveActivity.put(user_id, %{"appId" => "interview-copilot", "title" => "Interview Copilot"})

    LiveActivity.clear_if_app(user_id, "watch-together")
    assert LiveActivity.get(user_id)["appId"] == "interview-copilot"

    LiveActivity.clear_if_app(user_id, "interview-copilot")
    assert LiveActivity.get(user_id) == nil
  end
end
