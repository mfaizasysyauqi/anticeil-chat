defmodule Anticeil.Core.EventBusTest do
  use ExUnit.Case, async: false

  alias Anticeil.Core.Events.EventBus

  test "subscribers receive published events on the namespaced topic" do
    :ok = EventBus.subscribe("test:topic")

    assert :ok = EventBus.publish("test:topic", %{"hello" => "world"})

    assert_receive {:anticeil_event, "test:topic", %{"hello" => "world"}}, 500
    :ok = EventBus.unsubscribe("test:topic")
  end

  test "compute requests produce a correlated envelope" do
    :ok = EventBus.subscribe("rust:compute")

    assert {:ok, id, event} =
             EventBus.request_compute("audio.transcribe", %{"channelId" => "ch_1"})

    assert event["type"] == "compute.request"
    assert event["id"] == id
    assert event["op"] == "audio.transcribe"
    assert is_binary(event["ts"])

    assert_receive {:anticeil_event, "rust:compute", received}, 500
    assert received["id"] == id
    :ok = EventBus.unsubscribe("rust:compute")
  end

  test "result envelopes keep the request id for correlation" do
    envelope =
      EventBus.compute_envelope("compute.result", "req_1", %{
        "ok" => true,
        "data" => %{"text" => "hi"}
      })

    assert envelope["type"] == "compute.result"
    assert envelope["id"] == "req_1"
    assert envelope["data"] == %{"text" => "hi"}
  end
end
