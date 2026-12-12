defmodule AnticeilChatApi.Realtime.Sessions do
  alias AnticeilChatApi.Realtime.Session

  @registry AnticeilChatApi.Realtime.Registry
  @supervisor AnticeilChatApi.Realtime.SessionSupervisor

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
