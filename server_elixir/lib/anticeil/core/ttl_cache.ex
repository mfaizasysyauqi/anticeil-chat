defmodule Anticeil.Core.TtlCache do
  @moduledoc """
  Cache ETS ber-TTL singkat untuk hasil perhitungan mahal (mis. cek akses
  channel). Tabel dimiliki GenServer ini agar hidup selama aplikasi berjalan.
  """

  use GenServer

  @table :anticeil_ttl_cache
  @sweep_threshold 100_000

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def fetch(key, ttl_ms, fun) when is_function(fun, 0) do
    now = System.monotonic_time(:millisecond)

    case :ets.lookup(@table, key) do
      [{^key, value, expires_at}] when expires_at > now ->
        value

      _ ->
        value = fun.()
        maybe_sweep(now)
        :ets.insert(@table, {key, value, now + ttl_ms})
        value
    end
  end

  def invalidate(key), do: :ets.delete(@table, key)

  defp maybe_sweep(now) do
    if :ets.info(@table, :size) > @sweep_threshold do
      :ets.select_delete(@table, [{{:"$1", :"$2", :"$3"}, [{:"=<", :"$3", now}], [true]}])
    end

    :ok
  end

  @impl true
  def init(_opts) do
    :ets.new(@table, [
      :named_table,
      :public,
      :set,
      read_concurrency: true,
      write_concurrency: true
    ])

    {:ok, %{}}
  end
end
