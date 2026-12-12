defmodule Anticeil.Core.Telemetry do
  require Logger

  @events [[:phoenix, :endpoint, :stop]]

  def events, do: @events

  def setup do
    :telemetry.attach_many("anticeil-endpoint-logger", @events, &__MODULE__.handle_event/4, nil)
  end

  def handle_event([:phoenix, :endpoint, :stop], measurements, metadata, _config) do
    duration_ms = System.convert_time_unit(measurements[:duration] || 0, :native, :millisecond)
    conn = metadata[:conn]
    method = if conn, do: conn.method, else: ""
    path = if conn, do: conn.request_path, else: ""
    Logger.debug("[telemetry] #{method} #{path} #{duration_ms}ms")
  end
end
