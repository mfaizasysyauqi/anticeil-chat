defmodule Anticeil.Realtime.Sessions do
  alias Anticeil.Features.Realtime.Runtime.Session

  @registry Anticeil.Realtime.Registry
  @supervisor Anticeil.Features.Realtime.Runtime.SessionSupervisor

  def lookup(sid) do
    case Registry.lookup(@registry, sid) do
      [{pid, _}] -> pid
      [] -> nil
    end
  end

  def get_or_start(sid) do
    case lookup(sid) do
      nil ->
        case DynamicSupervisor.start_child(@supervisor, {Session, sid}) do
          {:ok, pid} -> pid
          {:error, {:already_started, pid}} -> pid
          {:error, _} -> lookup(sid)
        end

      pid ->
        pid
    end
  end

  def generate_sid do
    :crypto.strong_rand_bytes(15) |> Base.url_encode64(padding: false)
  end
end
