defmodule AnticeilChatApi.Features.Community.Engine.Schema do
  alias AnticeilChatApi.Core.Db

  @schema_key {__MODULE__, :ready}
  @ddl File.read!(Path.join(__DIR__, "schema.sql"))

  def ddl, do: @ddl

  def ensure_schema do
    if :persistent_term.get(@schema_key, false) do
      :ok
    else
      connection_failed =
        @ddl
        |> Db.script_statements()
        |> Enum.reduce(false, fn statement, failed ->
          case Db.query(statement) do
            {:error, :postgres_unreachable} -> true
            {:error, %DBConnection.ConnectionError{}} -> true
            _ -> failed
          end
        end)

      unless connection_failed do
        :persistent_term.put(@schema_key, true)
      end

      :ok
    end
  end
end
