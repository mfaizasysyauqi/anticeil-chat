defmodule AnticeilChatApi.Features.Community.Engine.Bootstrap do
  alias AnticeilChatApi.Features.Community.Engine.{KvParity, Migrations, Schema, State}

  def ensure_tables do
    KvParity.hydrate_community_memory_from_kv()

    if State.get(:db_ready) == true do
      :ok
    else
      Schema.ensure_core_schema()
      Schema.ensure_extended_schema()
      Migrations.ensure_tables_migrations()
    end
  rescue
    _ -> :ok
  end
end
