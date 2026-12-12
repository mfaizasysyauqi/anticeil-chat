defmodule AnticeilChatApi.Features.Community.Engine.Schema do
  alias AnticeilChatApi.Core.Db

  @schema_key {__MODULE__, :ready}
  @core_schema_key {__MODULE__, :core_ready}
  @extended_schema_key {__MODULE__, :extended_ready}
  @ddl File.read!(Path.join(__DIR__, "schema.sql"))
  @core_ddl File.read!(Path.join(__DIR__, "core_schema.sql"))
  @extended_ddl File.read!(Path.join(__DIR__, "extended_schema.sql"))

  def ddl, do: @ddl
  def core_ddl, do: @core_ddl
  def extended_ddl, do: @extended_ddl

  def ensure_schema do
    ensure_flag(@schema_key, @ddl)
  end

  def ensure_core_schema do
    ensure_flag(@core_schema_key, @core_ddl)
  end

  def ensure_extended_schema do
    ensure_flag(@extended_schema_key, @extended_ddl)
    ensure_schema()
  end

  defp ensure_flag(key, ddl) do
    if :persistent_term.get(key, false) do
      :ok
    else
      connection_failed =
        ddl
        |> Db.script_statements()
        |> Enum.reduce(false, fn statement, failed ->
          case Db.query(statement) do
            {:error, :postgres_unreachable} -> true
            {:error, %DBConnection.ConnectionError{}} -> true
            _ -> failed
          end
        end)

      unless connection_failed do
        :persistent_term.put(key, true)
      end

      :ok
    end
  end
end
