defmodule AnticeilChatApi.Core.Db do
  alias AnticeilChatApi.Repo

  @offline_key {__MODULE__, :pg_offline_until}
  @offline_window_ms 30_000

  def query(sql, params \\ []) do
    now = System.monotonic_time(:millisecond)
    offline_until = :persistent_term.get(@offline_key, nil)

    if is_integer(offline_until) and now < offline_until do
      {:error, :postgres_unreachable}
    else
      case Repo.query(sql, params) do
        {:ok, %Postgrex.Result{columns: columns, rows: rows}} ->
          {:ok, rows_to_maps(columns, rows)}

        {:error, error} ->
          maybe_mark_offline(error)
          {:error, error}
      end
    end
  end

  def query!(sql, params \\ []) do
    case query(sql, params) do
      {:ok, rows} -> rows
      {:error, error} -> raise "database query failed: #{inspect(error)}"
    end
  end

  def exec_script(sql) do
    sql
    |> split_statements()
    |> Enum.reduce_while({:ok, []}, fn statement, _acc ->
      case query(statement) do
        {:ok, rows} -> {:cont, {:ok, rows}}
        error -> {:halt, error}
      end
    end)
  end

  def script_statements(sql), do: split_statements(sql)

  defp split_statements(sql) do
    sql
    |> split_statements([], "", false)
    |> Enum.reverse()
    |> Enum.map(&String.trim/1)
    |> Enum.reject(&(&1 == ""))
  end

  defp split_statements("", acc, current, _in_string), do: [current | acc]

  defp split_statements(<<char::utf8, rest::binary>>, acc, current, in_string) do
    case {char, in_string} do
      {?', false} -> split_statements(rest, acc, current <> "'", true)
      {?', true} -> split_statements(rest, acc, current <> "'", false)
      {?;, false} -> split_statements(rest, [current | acc], "", false)
      {_, _} -> split_statements(rest, acc, current <> <<char::utf8>>, in_string)
    end
  end

  defp rows_to_maps(columns, rows) when is_list(columns) and is_list(rows) do
    Enum.map(rows, fn row ->
      columns
      |> Enum.zip(row)
      |> Map.new(fn {column, value} -> {column, value} end)
    end)
  end

  defp rows_to_maps(_columns, _rows), do: []

  defp maybe_mark_offline(%DBConnection.ConnectionError{}) do
    mark_offline()
  end

  defp maybe_mark_offline(%Postgrex.Error{postgres: %{code: code}})
       when code in [
              :connection_exception,
              :connection_does_not_exist,
              :connection_failure,
              :sqlserver_rejected_establishment_of_sqlconnection,
              :cannot_connect_now,
              :admin_shutdown,
              :crash_shutdown,
              :protocol_violation
            ] do
    mark_offline()
  end

  defp maybe_mark_offline(_error), do: :ok

  defp mark_offline do
    :persistent_term.put(
      @offline_key,
      System.monotonic_time(:millisecond) + @offline_window_ms
    )
  end
end
