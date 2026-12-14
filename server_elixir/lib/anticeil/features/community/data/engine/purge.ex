defmodule Anticeil.Features.Community.Engine.Purge do
  alias Anticeil.Core.Db
  alias Anticeil.Features.Community.Engine.{DmMembers, KvParity}
  alias Anticeil.Features.Community.Runtime.State
  alias Anticeil.Features.Media.Storage

  @official_hub_id "anticeil"

  def purge_channel(channel_id) do
    purge_channels([channel_id])
  end

  def purge_channels(channel_ids) do
    channel_ids =
      channel_ids
      |> List.wrap()
      |> Enum.map(&to_string/1)
      |> Enum.reject(&(&1 == ""))
      |> Enum.uniq()

    if channel_ids == [] do
      :ok
    else
      purge_media(%{channelIds: channel_ids})
      purge_message_hides(channel_ids)
      delete_rows_by_column("channel_id", channel_ids)

      Db.query("DELETE FROM anticeil_community_channels WHERE id = ANY($1::text[])", [
        channel_ids
      ])

      drop_memory_channels(channel_ids)
      :ok
    end
  end

  def purge_hub(hub_id) do
    hub_id = to_string(hub_id)

    if hub_id in ["", @official_hub_id] do
      :ok
    else
      channel_ids = channel_ids_for_hub(hub_id)
      purge_channels(channel_ids)
      purge_media(%{colonyIds: [hub_id]})
      delete_rows_by_column("hub_id", [hub_id])
      Db.query("DELETE FROM anticeil_community_hubs WHERE id = $1", [hub_id])
      drop_memory_hub(hub_id)
      :ok
    end
  end

  def purge_media_for_messages(message_ids) do
    message_ids =
      message_ids
      |> List.wrap()
      |> Enum.map(&to_string/1)
      |> Enum.reject(&(&1 == ""))
      |> Enum.uniq()

    if message_ids == [] do
      :ok
    else
      case Db.query(
             "SELECT s3_key FROM anticeil_media_objects WHERE message_id = ANY($1::text[])",
             [
               message_ids
             ]
           ) do
        {:ok, rows} ->
          rows
          |> Enum.map(& &1["s3_key"])
          |> Enum.reject(&(&1 in [nil, ""]))
          |> Enum.each(&delete_media_object/1)

          Db.query("DELETE FROM anticeil_media_objects WHERE message_id = ANY($1::text[])", [
            message_ids
          ])

        _ ->
          :ok
      end
    end
  end

  def maybe_purge_empty_hub(hub_id) do
    if hub_id not in [nil, "", @official_hub_id] and empty_hub?(hub_id) do
      purge_hub(hub_id)
      Anticeil.Realtime.Broadcast.emit_global("COMMUNITY_HUB_DELETED", %{"id" => hub_id})
      {:ok, %{success: true, id: hub_id}}
    else
      :not_empty
    end
  end

  def empty_hub?(hub_id) do
    db_has_no_human_member?(hub_id) and kv_has_no_member?(hub_id) and
      memory_has_no_member?(hub_id)
  end

  defp db_has_no_human_member?(hub_id) do
    case Db.query(
           """
           SELECT COUNT(*)::int AS count
           FROM anticeil_community_members
           WHERE hub_id = $1 AND COALESCE(role, 'member') != 'bot'
           """,
           [hub_id]
         ) do
      {:ok, [row | _]} -> to_int(row["count"]) == 0
      _ -> false
    end
  end

  defp kv_has_no_member?(hub_id) do
    case Anticeil.Core.Kv.get("colony_members_kv", %{}) do
      %{} = members -> map_size(Map.get(members, hub_id, %{}) || %{}) == 0
      _ -> true
    end
  end

  defp memory_has_no_member?(hub_id) do
    case State.get(:memory_hub_members) do
      %{} = members -> map_size(Map.get(members, hub_id, %{}) || %{}) == 0
      _ -> true
    end
  end

  def purge_orphans do
    empty_hubs =
      case Db.query("SELECT id FROM anticeil_community_hubs WHERE id != $1", [@official_hub_id]) do
        {:ok, rows} ->
          ids = rows |> Enum.map(& &1["id"]) |> Enum.filter(&empty_hub?/1)
          Enum.each(ids, &purge_hub/1)
          length(ids)

        _ ->
          0
      end

    empty_group_dms =
      case Db.query("""
           SELECT id, dm_user_ids
           FROM anticeil_community_channels
           WHERE (is_direct_message = TRUE OR category = 'DIRECT MESSAGES' OR id LIKE 'gdm-%')
             AND dm_user_ids IS NOT NULL
             AND dm_user_ids != ''
           """) do
        {:ok, rows} ->
          ids =
            rows
            |> Enum.filter(fn row -> DmMembers.parse(row["dm_user_ids"]) == [] end)
            |> Enum.map(& &1["id"])

          purge_channels(ids)
          length(ids)

        _ ->
          0
      end

    orphan_messages = purge_orphan_messages()
    orphan_channels = purge_orphan_hub_channels()
    purge_orphan_media()
    purge_orphan_channel_rows()

    %{
      hubsPurged: empty_hubs,
      groupDmsPurged: empty_group_dms,
      orphanChannelsPurged: orphan_channels,
      orphanMessagesPurged: orphan_messages
    }
  end

  defp purge_orphan_hub_channels do
    case Db.query("""
         SELECT c.id
         FROM anticeil_community_channels c
         WHERE COALESCE(c.hub_id, 'anticeil') != 'anticeil'
           AND NOT EXISTS (
             SELECT 1 FROM anticeil_community_hubs h WHERE h.id = c.hub_id
           )
         """) do
      {:ok, rows} ->
        ids = Enum.map(rows, & &1["id"])
        purge_channels(ids)
        length(ids)

      _ ->
        0
    end
  end

  defp purge_orphan_messages do
    case Db.query("""
         SELECT m.id
         FROM anticeil_community_messages m
         WHERE NOT EXISTS (
           SELECT 1 FROM anticeil_community_channels c WHERE c.id = m.channel_id
         )
         """) do
      {:ok, rows} ->
        ids = Enum.map(rows, & &1["id"])
        purge_media_for_messages(ids)

        if ids != [] do
          Db.query("DELETE FROM anticeil_message_hides WHERE message_id = ANY($1::text[])", [ids])
          Db.query("DELETE FROM anticeil_community_messages WHERE id = ANY($1::text[])", [ids])
        end

        length(ids)

      _ ->
        0
    end
  end

  defp purge_orphan_media do
    condition = """
    (mo.message_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM anticeil_community_messages m WHERE m.id::text = mo.message_id::text
    ))
    OR (mo.message_id IS NULL AND mo.channel_id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM anticeil_community_channels c WHERE c.id::text = mo.channel_id::text
    ))
    """

    case Db.query("SELECT mo.s3_key FROM anticeil_media_objects mo WHERE #{condition}") do
      {:ok, rows} ->
        rows
        |> Enum.map(& &1["s3_key"])
        |> Enum.reject(&(&1 in [nil, ""]))
        |> Enum.each(&delete_media_object/1)

        Db.query("DELETE FROM anticeil_media_objects mo WHERE #{condition}")

      _ ->
        :ok
    end
  end

  defp purge_orphan_channel_rows do
    "channel_id"
    |> columns_with_type()
    |> Enum.each(fn {table, _data_type} ->
      if table != "anticeil_media_objects" do
        quoted = quote_identifier(table)

        Db.query("""
        DELETE FROM #{quoted} t
        WHERE t.channel_id IS NOT NULL
          AND NOT EXISTS (
            SELECT 1 FROM anticeil_community_channels c
            WHERE c.id::text = t.channel_id::text
          )
        """)
      end
    end)
  end

  defp channel_ids_for_hub(hub_id) do
    case Db.query("SELECT id FROM anticeil_community_channels WHERE hub_id = $1", [hub_id]) do
      {:ok, rows} -> Enum.map(rows, & &1["id"])
      _ -> []
    end
  end

  defp purge_message_hides(channel_ids) do
    Db.query(
      """
      DELETE FROM anticeil_message_hides
      WHERE message_id IN (
        SELECT id FROM anticeil_community_messages WHERE channel_id = ANY($1::text[])
      )
      """,
      [channel_ids]
    )
  end

  defp purge_media(filters) do
    channel_ids = Map.get(filters, :channelIds, [])
    colony_ids = Map.get(filters, :colonyIds, [])

    case Db.query(
           """
           SELECT s3_key FROM anticeil_media_objects
           WHERE channel_id::text = ANY($1::text[]) OR colony_id::text = ANY($2::text[])
           """,
           [channel_ids, colony_ids]
         ) do
      {:ok, rows} ->
        rows
        |> Enum.map(& &1["s3_key"])
        |> Enum.reject(&(&1 in [nil, ""]))
        |> Enum.each(&delete_media_object/1)

        Db.query(
          """
          DELETE FROM anticeil_media_objects
          WHERE channel_id::text = ANY($1::text[]) OR colony_id::text = ANY($2::text[])
          """,
          [channel_ids, colony_ids]
        )

      _ ->
        :ok
    end
  end

  defp delete_media_object(s3_key) do
    Storage.delete_stored_media_object(s3_key)
  rescue
    _ -> :ok
  end

  defp delete_rows_by_column(column, values) do
    column
    |> columns_with_type()
    |> Enum.each(fn {table, data_type} ->
      condition =
        case data_type do
          "character varying" -> "#{quote_identifier(column)} = ANY($1::varchar[])"
          "text" -> "#{quote_identifier(column)} = ANY($1::text[])"
          _ -> "#{quote_identifier(column)}::text = ANY($1::text[])"
        end

      Db.query("DELETE FROM #{quote_identifier(table)} WHERE #{condition}", [values])
    end)
  end

  defp columns_with_type(column) do
    case Db.query(
           """
           SELECT c.table_name, c.data_type
           FROM information_schema.columns c
           JOIN information_schema.tables t
             ON t.table_schema = c.table_schema AND t.table_name = c.table_name
           WHERE c.table_schema = 'public'
             AND c.column_name = $1
             AND t.table_type = 'BASE TABLE'
           """,
           [column]
         ) do
      {:ok, rows} -> Enum.map(rows, &{&1["table_name"], &1["data_type"]})
      _ -> []
    end
  end

  defp quote_identifier(name) do
    ~s("#{String.replace(to_string(name), ~s("), ~s(""))}")
  end

  defp drop_memory_channels(channel_ids) do
    State.update(:memory_channels, fn channels ->
      Enum.reject(List.wrap(channels), &(is_map(&1) and to_string(&1["id"]) in channel_ids))
    end)

    State.update(:memory_messages, fn messages ->
      messages = if is_map(messages), do: messages, else: %{}
      Map.drop(messages, channel_ids)
    end)

    KvParity.persist_core_store_kv("channels", State.get(:memory_channels))
    KvParity.persist_core_store_kv("messages", State.get(:memory_messages))
  end

  defp drop_memory_hub(hub_id) do
    State.update(:memory_hubs, fn hubs ->
      Enum.reject(List.wrap(hubs), &(is_map(&1) and &1["id"] == hub_id))
    end)

    for store <- [
          :memory_hub_members,
          :memory_roles,
          :memory_invites,
          :memory_bans
        ] do
      State.update(store, &Map.delete(&1 || %{}, hub_id))
    end

    for {store, state_key} <- [
          {"hubs", :memory_hubs},
          {"members", :memory_hub_members},
          {"roles", :memory_roles},
          {"invites", :memory_invites},
          {"bans", :memory_bans}
        ] do
      KvParity.persist_core_store_kv(store, State.get(state_key))
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
