defmodule Anticeil.Features.Community.RouteRegistryTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Community.Engine.RouteRegistry
  alias Anticeil.Features.Community.Engine.RouteRegistry.{Matcher, Routes}

  test "matches the same engine routes under every HTTP prefix" do
    for prefix <- ["community", "messages", "colony"] do
      assert {:get_channels, %{}} = Matcher.match("GET", [prefix, "channels"])
      assert {:get_unread_counts, %{}} = Matcher.match("GET", [prefix, "unread-counts"])
      assert {:get_notifications, %{}} = Matcher.match("GET", [prefix, "notifications"])
    end
  end

  test "treats colonies and hubs as the same resource" do
    assert {:get_hub_emojis, %{"hubId" => "h1"}} =
             Matcher.match("GET", ["colony", "colonies", "h1", "emojis"])

    assert {:get_hub_emojis, %{"hubId" => "h1"}} = Matcher.match("GET", ["hubs", "h1", "emojis"])
  end

  test "matches social and colony lifecycle routes" do
    assert {:get_friends, %{}} = Matcher.match("GET", ["community", "friends"])

    assert {:get_friend_requests, %{}} =
             Matcher.match("GET", ["community", "friends", "requests"])

    assert {:send_friend_request, %{}} =
             Matcher.match("POST", ["community", "friends", "request"])

    assert {:accept_friend_request, %{"id" => "req1"}} =
             Matcher.match("POST", ["community", "friends", "request", "req1", "accept"])

    assert {:ignore_friend_request, %{"id" => "req1"}} =
             Matcher.match("POST", ["community", "friends", "request", "req1", "ignore"])

    assert {:delete_friend, %{"friendId" => "u2"}} =
             Matcher.match("DELETE", ["community", "friends", "u2"])

    assert {:get_blocked_users, %{}} =
             Matcher.match("GET", ["community", "users", "blocked"])

    assert {:block_user, %{}} = Matcher.match("POST", ["community", "users", "block"])

    assert {:unblock_user, %{"targetUserId" => "u2"}} =
             Matcher.match("DELETE", ["community", "users", "block", "u2"])

    assert {:get_message_requests, %{}} =
             Matcher.match("GET", ["community", "message-requests"])

    assert {:get_hubs, %{}} = Matcher.match("GET", ["colony", "colonies"])
    assert {:create_hub, %{}} = Matcher.match("POST", ["colony", "colonies"])

    assert {:leave_hub, %{"id" => "h1"}} =
             Matcher.match("POST", ["colony", "colonies", "h1", "leave"])

    assert {:get_roles, %{"hubId" => "h1"}} =
             Matcher.match("GET", ["colony", "colonies", "h1", "roles"])

    assert {:get_colony_members, %{"hubId" => "h1"}} =
             Matcher.match("GET", ["colony", "colonies", "h1", "members"])

    assert {:clear_dm_history, %{"channelId" => "dm-a-b"}} =
             Matcher.match("DELETE", ["colony", "channels", "dm-a-b", "history"])
  end

  test "every registered route resolves to a handler" do
    handlers = RouteRegistry.handlers()

    missing =
      Routes.routes()
      |> Enum.map(fn {_method, _pattern, handler} -> handler end)
      |> Enum.uniq()
      |> Enum.reject(&Map.has_key?(handlers, &1))

    assert missing == []
  end
end
