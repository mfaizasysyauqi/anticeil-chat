defmodule Anticeil.Shared.Compute.RustBridge do
  @moduledoc """
  Jembatan sinkron ke worker compute Rust (`server_rust`) lewat protokol JSONL
  di stdin/stdout. Envelope mengikuti kontrak `compute.request` / `compute.result`
  dari `Anticeil.Core.Events.EventBus`.

  Lokasi binary dapat dioverride lewat config `:anticeil_chat_api, __MODULE__,
  binary_path: ...` atau env `ANTICEIL_COMPUTE_BIN`; default-nya binary debug
  `server_rust/target/debug/anticeil-compute`.
  """

  require Logger

  alias Anticeil.Core.Events.EventBus
  alias Anticeil.Core.Ids

  @timeout 10_000
  @env_var "ANTICEIL_COMPUTE_BIN"
  @repo_root Path.expand("../../../../..", __DIR__)

  def compute(op, payload, opts \\ []) when is_binary(op) do
    id = Ids.generate_ap_id(26)
    request = EventBus.compute_envelope("compute.request", id, %{"op" => op, "payload" => payload})
    EventBus.publish("rust:compute", request)

    result =
      with {:ok, binary} <- binary_path(),
           {:ok, response} <- run(binary, request, Keyword.get(opts, :timeout, @timeout)) do
        case response do
          %{"ok" => true, "data" => data} -> {:ok, data}
          %{"ok" => false, "error" => error} -> {:error, error}
          _ -> {:error, :invalid_response}
        end
      end

    publish_result(id, result)
    result
  end

  def binary_path do
    configured =
      :anticeil_chat_api
      |> Application.get_env(__MODULE__, [])
      |> Keyword.get(:binary_path)

    candidates = [
      configured,
      System.get_env(@env_var),
      build_path("debug", "anticeil-compute.exe"),
      build_path("debug", "anticeil-compute"),
      build_path("release", "anticeil-compute.exe"),
      build_path("release", "anticeil-compute")
    ]

    case Enum.find(candidates, &(is_binary(&1) and &1 != "" and File.exists?(&1))) do
      nil -> {:error, :compute_binary_not_found}
      path -> {:ok, path}
    end
  end

  defp build_path(profile, name) do
    Path.join([@repo_root, "server_rust", "target", profile, name])
  end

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
