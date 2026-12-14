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

  test "telemetry mencatat hasil compute dan p95 per op" do
    before = Telemetry.stats()

    assert {:ok, %{"pong" => true}} = RustBridge.compute("ping", %{})

    after_stats = Telemetry.stats()
    assert after_stats.completed >= before.completed + 1
    assert after_stats.failed == before.failed
    assert is_integer(after_stats.p95_ms)
    assert after_stats.per_op["ping"].count >= 1
    assert is_integer(after_stats.per_op["ping"].p95_ms)
  end

  test "NIF menangani op mikro dan menolak op berat" do
    alias Anticeil.Shared.Compute.Native

    assert Native.supports("ping")
    refute Native.supports("cv.extract")
    assert {:ok, "{\"pong\":true}"} = Native.compute("ping", "{}")
    assert {:error, message} = Native.compute("cv.extract", "{}")
    assert message =~ "tidak diizinkan"
  end

  test "op mikro dikirim lewat NIF, op berat lewat port" do
    :ok = EventBus.subscribe("rust:compute")

    assert {:ok, %{"pong" => true}} = RustBridge.compute("ping", %{})
    assert_receive {:anticeil_event, "rust:compute", nif_request}, 1_000
    assert nif_request["op"] == "ping"
    assert nif_request["transport"] == "nif"

    assert {:ok, %{"text" => "Halo"}} = RustBridge.compute("cv.extract", %{"rawText" => "Halo"})
    assert_receive {:anticeil_event, "rust:compute", port_request}, 1_000
    assert port_request["op"] == "cv.extract"
    assert port_request["transport"] == "port"

    EventBus.unsubscribe("rust:compute")
  end

  test "persistent worker memakai satu port untuk banyak request" do
    assert {:ok, _} = RustBridge.compute("cv.extract", %{"rawText" => "halo"})
    %{port: first_port, port_open: true} = Worker.status()

    assert {:ok, _} = RustBridge.compute("cv.extract", %{"rawText" => "halo"})
    %{port: second_port, port_open: true, pending: 0} = Worker.status()

    assert first_port == second_port
  end

  test "pool worker dibatasi oleh pool_size" do
    assert {:ok, _} = RustBridge.compute("cv.extract", %{"rawText" => "halo"})
    %{open_ports: open_ports, pool_size: pool_size} = Worker.status()

    assert open_ports >= 1
    assert open_ports <= pool_size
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
