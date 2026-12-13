defmodule Anticeil.Core.PrincipalCache do
  use GenServer

  @table :anticeil_principal_cache

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  def table_name, do: @table

  @impl true
  def init(_opts) do
    table =
      case :ets.whereis(@table) do
        :undefined -> :ets.new(@table, [:named_table, :public, :set, read_concurrency: true])
        existing -> existing
      end

    {:ok, %{table: table}}
  end
end
