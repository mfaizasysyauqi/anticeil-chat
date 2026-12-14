defmodule Anticeil.Shared.Compute.RustBridge do
  @moduledoc """
  Jembatan sinkron ke worker compute Rust (`server_rust`) lewat protokol JSONL
  di stdin/stdout. Envelope mengikuti kontrak `compute.request` / `compute.result`
  dari `Anticeil.Core.Events.EventBus`.

  Request dilayani `Anticeil.Shared.Compute.Worker` (satu Port persisten) bila
  prosesnya hidup; jika tidak, dipakai spawn satu kali. Lokasi binary diatur di
  `Anticeil.Shared.Compute.Binary`.
  """

  require Logger

  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Core.Ids
  alias Anticeil.Shared.Compute.{Binary, Native, Worker}

  @timeout 10_000

  def compute(op, payload, opts \\ []) when is_binary(op) do
    id = Ids.generate_ap_id(26)
    use_native = native_supports?(op)

    request =
      EventBus.compute_envelope("compute.request", id, %{"op" => op, "payload" => payload})

    EventBus.publish(
      "rust:compute",
      Map.put(request, "transport", if(use_native, do: "nif", else: "port"))
    )

    result =
      if use_native do
        dispatch_native(op, payload)
      else
        dispatch(request, Keyword.get(opts, :timeout, @timeout))
      end

    publish_result(id, result)
    result
  end

  def binary_path, do: Binary.path()

  defp native_supports?(op) do
    Native.supports(op)
  rescue
    ErlangError -> false
  end

  defp dispatch_native(op, payload) do
    case Native.compute(op, Jason.encode!(payload)) do
      {:ok, result_json} -> Jason.decode(result_json)
      {:error, reason} -> {:error, reason}
    end
  end

  defp dispatch(request, timeout) do
    if Process.whereis(Worker) do
      Worker.request(request, timeout)
    else
      with {:ok, binary} <- binary_path(),
           {:ok, response} <- run(binary, request, timeout) do
        normalize(response)
      end
    end
  end

  defp normalize(%{"ok" => true, "data" => data}), do: {:ok, data}
  defp normalize(%{"ok" => false, "error" => error}), do: {:error, error}
  defp normalize(_response), do: {:error, :invalid_response}

  defp publish_result(id, {:ok, data}) do
    EventBus.publish(
      "rust:result",
      EventBus.compute_envelope("compute.result", id, %{"ok" => true, "data" => data})
    )
  end

  defp publish_result(id, {:error, reason}) do
    EventBus.publish(
      "rust:result",
      EventBus.compute_envelope("compute.result", id, %{
        "ok" => false,
        "error" => inspect(reason)
      })
    )
  end

  defp run(binary, request, timeout) do
    encoded = Jason.encode!(request)

    port =
      Port.open({:spawn_executable, binary}, [
        :binary,
        :exit_status,
        :use_stdio,
        args: []
      ])

    Port.command(port, encoded <> "\n")
    await_response(port, "", timeout)
  rescue
    error ->
      Logger.warning("rust compute tidak bisa dijalankan: #{inspect(error)}")
      {:error, :compute_spawn_failed}
  end

  defp await_response(port, buffer, timeout) do
    receive do
      {^port, {:data, data}} ->
        buffer = buffer <> data

        case String.split(buffer, "\n", parts: 2) do
          [line, _rest] -> finish(port, line)
          [_partial] -> await_response(port, buffer, timeout)
        end

      {^port, {:exit_status, status}} ->
        if String.trim(buffer) == "" do
          {:error, {:compute_exit, status}}
        else
          finish(port, buffer)
        end
    after
      timeout ->
        close(port)
        {:error, :compute_timeout}
    end
  end

  defp finish(port, line) do
    close(port)

    case Jason.decode(line) do
      {:ok, response} when is_map(response) -> {:ok, response}
      _ -> {:error, :invalid_json}
    end
  end

  defp close(port) do
    if Port.info(port), do: Port.close(port)
    :ok
  end
end
