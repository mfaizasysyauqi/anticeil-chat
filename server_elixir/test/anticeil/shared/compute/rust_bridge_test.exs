defmodule Anticeil.Shared.Compute.RustBridgeTest do
  use ExUnit.Case, async: false

  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Shared.Compute.{RustBridge, Telemetry, Worker}

  test "compute mempublikasikan request dan result ke event bus" do
    :ok = EventBus.subscribe("rust:compute")
    :ok = EventBus.subscribe("rust:result")

    assert {:ok, %{"text" => "Halo"}} =
             RustBridge.compute("cv.extract", %{"rawText" => "Halo"})

    assert_receive {:anticeil_event, "rust:compute", request}, 1_000
    assert request["type"] == "compute.request"
    assert request["op"] == "cv.extract"

    assert_receive {:anticeil_event, "rust:result", result}, 1_000
    assert result["id"] == request["id"]
    assert result["ok"] == true
    assert result["data"]["text"] == "Halo"

    EventBus.unsubscribe("rust:compute")
    EventBus.unsubscribe("rust:result")
  end

  test "error compute tetap mengirim result dengan id yang sama" do
    :ok = EventBus.subscribe("rust:result")

    assert {:error, message} = RustBridge.compute("cv.unknown", %{})
    assert message =~ "unknown cv op"

    assert_receive {:anticeil_event, "rust:result", result}, 1_000
    assert result["ok"] == false
    assert result["error"] =~ "unknown cv op"

    EventBus.unsubscribe("rust:result")
  end

  test "telemetry mencatat hasil compute" do
    before = Telemetry.stats()

    assert {:ok, %{"pong" => true}} = RustBridge.compute("ping", %{})

    after_stats = Telemetry.stats()
    assert after_stats.completed >= before.completed + 1
    assert after_stats.failed == before.failed
  end

  test "persistent worker memakai satu port untuk banyak request" do
    assert {:ok, _} = RustBridge.compute("ping", %{})
    %{port: first_port, port_open: true} = Worker.status()

    assert {:ok, _} = RustBridge.compute("ping", %{})
    %{port: second_port, port_open: true, pending: 0} = Worker.status()

    assert first_port == second_port
  end

  test "persistent worker melayani request bersamaan dengan korelasi id" do
    results =
      1..8
      |> Enum.map(fn index ->
        Task.async(fn -> RustBridge.compute("cv.extract", %{"rawText" => "pesan #{index}"}) end)
      end)
      |> Task.await_many(15_000)

    texts = Enum.map(results, fn {:ok, %{"text" => text}} -> text end)
    assert length(Enum.uniq(texts)) == 8
    assert Worker.status().pending == 0
  end
end
