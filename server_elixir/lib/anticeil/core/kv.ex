defmodule Anticeil.Core.Kv do
  use GenServer

  alias Anticeil.Core.Db
  alias Anticeil.Core.SecretStore

  @memory_table :anticeil_kv_memory
  @pending_table :anticeil_kv_pending
  @cache_table :anticeil_kv_cache
  @cache_ttl_ms 10_000
  @flush_interval 5_000

  @upsert_sql """
  INSERT INTO anticeil_key_value (key, value, updated_at)
  VALUES ($1, $2, NOW())
  ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = NOW()
  """

  def start_link(opts \\ []) do
    GenServer.start_link(__MODULE__, opts, name: __MODULE__)
  end

  def get(key, default \\ nil) do
    ttl = cache_ttl_ms()

    if ttl <= 0 do
      load_uncached(key, default)
    else
      now = System.monotonic_time(:millisecond)

      case :ets.lookup(@cache_table, key) do
        [{^key, value, expires_at}] when expires_at > now ->
          value

        _ ->
          load_through(key, default, now, ttl)
      end
    end
  end

  defp cache_ttl_ms do
    Application.get_env(:anticeil_chat_api, :kv_cache_ttl_ms, @cache_ttl_ms)
  end

  defp load_uncached(key, default) do
    case :ets.lookup(@pending_table, key) do
      [{^key, %{value: value}}] ->
        value

      [] ->
        case Db.query("SELECT value FROM anticeil_key_value WHERE key = $1 LIMIT 1", [key]) do
          {:ok, [%{"value" => value}]} when not is_nil(value) -> decode_value(value)
          _ ->
            case :ets.lookup(@memory_table, key) do
              [{^key, value}] -> value
              [] -> default
            end
        end
    end
  end

  defp load_through(key, default, now, ttl) do
    case :ets.lookup(@pending_table, key) do
      [{^key, %{value: value}}] ->
        value

      [] ->
        case Db.query("SELECT value FROM anticeil_key_value WHERE key = $1 LIMIT 1", [key]) do
          {:ok, [%{"value" => value}]} when not is_nil(value) ->
            decoded = decode_value(value)
            :ets.insert(@cache_table, {key, decoded, now + ttl})
            decoded

          _ ->
            case :ets.lookup(@memory_table, key) do
              [{^key, value}] ->
                :ets.insert(@cache_table, {key, value, now + ttl})
                value

              [] ->
                default
            end
        end
    end
  end

  def set(key, value) do
    :ets.insert(@memory_table, {key, value})
    :ets.delete(@cache_table, key)
    version = System.unique_integer([:monotonic])

    case Db.query(@upsert_sql, [key, Jason.encode!(SecretStore.encode_for_storage(key, value))]) do
      {:ok, _} ->
        :ets.delete_object(@pending_table, {key, :pending})
        value

      {:error, _} ->
        :ets.insert(@pending_table, {key, %{value: value, version: version}})
        GenServer.cast(__MODULE__, :schedule_flush)
        value
    end
  end

  def entries do
    :ets.tab2list(@memory_table)
  end

  @impl true
  def init(_opts) do
    :ets.new(@memory_table, [:named_table, :public, :set, read_concurrency: true])
    :ets.new(@pending_table, [:named_table, :public, :set, read_concurrency: true])

    :ets.new(@cache_table, [
      :named_table,
      :public,
      :set,
      read_concurrency: true,
      write_concurrency: true
    ])

    {:ok, %{timer: nil}}
  end

  @impl true
  def handle_cast(:schedule_flush, state) do
    if state.timer do
      {:noreply, state}
    else
      timer = Process.send_after(self(), :flush, @flush_interval)
      {:noreply, %{state | timer: timer}}
    end
  end

  @impl true
  def handle_info(:flush, state) do
    flush_pending()
    {:noreply, %{state | timer: nil}}
  end

  defp flush_pending do
    entries = :ets.tab2list(@pending_table)

    Enum.each(entries, fn {key, %{value: value, version: version}} ->
      newest_in_memory =
        case :ets.lookup(@memory_table, key) do
          [{^key, current}] -> current
          [] -> value
        end

      if newest_in_memory != value do
        case :ets.lookup(@pending_table, key) do
          [{^key, %{version: ^version}}] -> :ets.delete(@pending_table, key)
          _ -> :ok
        end
      else
        case Db.query(@upsert_sql, [key, Jason.encode!(SecretStore.encode_for_storage(key, value))]) do
          {:ok, _} ->
            case :ets.lookup(@pending_table, key) do
              [{^key, %{version: ^version}}] -> :ets.delete(@pending_table, key)
              _ -> :ok
            end

          {:error, _} ->
            GenServer.cast(__MODULE__, :schedule_flush)
        end
      end
    end)
  end

  defp decode_value(value) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> SecretStore.decode_from_storage(decoded)
      _ -> value
    end
  end

  defp decode_value(value), do: value
end
