defmodule Anticeil.Events.SubscribersTest do
  use ExUnit.Case, async: false

  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Features.Badges.Events.Subscribers.BadgeUpdates
  alias Anticeil.Features.Community.Events.Subscribers.{Automod, Notifications}
  alias Anticeil.Features.Realtime.Events.Subscribers.Presence

  test "automod subscriber menghitung insiden per rule" do
    before = Map.get(Automod.stats(), "customBlocklist", 0)

    :ok = EventBus.publish("automod:incident", %{"rule" => "customBlocklist"})

    assert Map.get(Automod.stats(), "customBlocklist", 0) == before + 1
  end

  test "notifications subscriber menghitung notifikasi per user" do
    user = "notif-user-#{System.unique_integer([:positive])}"
    assert Notifications.unread_count(user) == 0

    :ok = EventBus.publish("notifications:created", %{"userId" => user})
    :ok = EventBus.publish("notifications:created", %{"userId" => user})

    assert Notifications.unread_count(user) == 2
    assert Notifications.stats().total >= 2
  end

  test "presence subscriber melacak user online" do
    user = "presence-user-#{System.unique_integer([:positive])}"

    :ok = EventBus.publish("presence:joined", %{"userId" => user})
    assert user in Presence.online_users()

    :ok = EventBus.publish("presence:left", %{"userId" => user})
    refute user in Presence.online_users()
  end

  test "badge subscriber mencatat update terakhir" do
    user = "badge-user-#{System.unique_integer([:positive])}"
    assert BadgeUpdates.last_update(user) == nil

    :ok = EventBus.publish("badges:updated", %{"userId" => user})

    assert is_binary(BadgeUpdates.last_update(user))
    assert BadgeUpdates.stats().total >= 1
  end
end
