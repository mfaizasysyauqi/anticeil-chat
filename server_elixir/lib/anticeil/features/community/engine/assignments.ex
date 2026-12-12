defmodule AnticeilChatApi.Features.Community.Engine.Assignments do
  alias AnticeilChatApi.Core.{Db, Time}
  alias AnticeilChatApi.Features.Community.Engine.{Bootstrap, KvParity}
  alias AnticeilChatApi.Features.Community.Moderation.Messages

  def get_assignments(caller_id, query \\ %{}) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      channel_id = query["channelId"]
      hub_id = query["hubId"]

      access_block =
        if channel_id not in [nil, ""] do
          case Messages.verify_channel_access(caller_id, channel_id) do
            %{ok: false} = access -> {access[:status] || 403, access[:error], access[:message]}
            _ -> nil
          end
        end

      if access_block do
        {status, error, message} = access_block
        {:error, status, %{error: error, message: message}}
      else
        Db.query("""
        DELETE FROM anticeil_assignments
        WHERE (channel_id IS NOT NULL AND channel_id != '' AND channel_id NOT IN (SELECT id FROM anticeil_community_channels))
           OR (hub_id IS NOT NULL AND hub_id != '' AND hub_id != 'anticeil' AND hub_id NOT IN (SELECT id FROM anticeil_community_hubs))
        """)

        {sql, params} =
          cond do
            channel_id not in [nil, ""] ->
              {"SELECT * FROM anticeil_assignments WHERE channel_id = $1 ORDER BY created_at DESC",
               [channel_id]}

            hub_id not in [nil, ""] ->
              {"SELECT * FROM anticeil_assignments WHERE hub_id = $1 ORDER BY created_at DESC",
               [hub_id]}

            true ->
              {"SELECT * FROM anticeil_assignments WHERE (user_id = $1 OR user_id = $2) ORDER BY created_at DESC",
               [caller_id, "all"]}
          end

        case Db.query(sql, params) do
          {:ok, rows} ->
            {:ok, Enum.map(rows, &map_assignment/1)}

          _ ->
            kv_items = KvParity.list_collection_kv("colony_assignments_kv")

            {:ok,
             Enum.filter(kv_items, fn a ->
               cond do
                 channel_id not in [nil, ""] -> a["channelId"] == channel_id
                 hub_id not in [nil, ""] -> a["hubId"] == hub_id
                 true -> a["assigneeId"] == caller_id or a["userId"] == caller_id
               end
             end)}
        end
      end
    end
  end

  def create_assignment(caller_id, body) do
    Bootstrap.ensure_tables()
    title = body["title"]

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      if title in [nil, ""] do
        {:error, 400, %{message: "Title is required"}}
      else
        id = body["id"] || "assign_#{System.system_time(:millisecond)}_#{random_suffix()}"
        now = Time.now_iso()
        tags = if is_list(body["tags"]), do: body["tags"], else: []

        assignment = %{
          "id" => id,
          "title" => title,
          "description" => body["description"] || "",
          "columnId" => body["columnId"] || "todo",
          "channelId" => body["channelId"] || "kanban-dev",
          "channelName" => body["channelName"] || "tugas-tim",
          "hubId" => body["hubId"] || "anticeil",
          "hubName" => body["hubName"] || "Anticeil Official",
          "assigneeId" => body["assigneeId"] || caller_id,
          "assigneeName" => body["assigneeName"] || "Member",
          "assigneeAvatar" => body["assigneeAvatar"] || nil,
          "priority" => body["priority"] || "medium",
          "dueDate" => body["dueDate"],
          "tags" => tags,
          "createdAt" => now
        }

        Db.query(
          "INSERT INTO anticeil_assignments (id, user_id, title, description, column_id, channel_id, channel_name, hub_id, hub_name, assignee_id, assignee_name, assignee_avatar, priority, due_date, tags, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)",
          [
            id,
            caller_id,
            title,
            assignment["description"],
            assignment["columnId"],
            assignment["channelId"],
            assignment["channelName"],
            assignment["hubId"],
            assignment["hubName"],
            assignment["assigneeId"],
            assignment["assigneeName"],
            assignment["assigneeAvatar"],
            assignment["priority"],
            assignment["dueDate"],
            Jason.encode!(tags),
            DateTime.utc_now(),
            DateTime.utc_now()
          ]
        )

        KvParity.upsert_collection_kv(
          "colony_assignments_kv",
          Map.put(assignment, "userId", caller_id)
        )

        {:ok, assignment}
      end
    end
  end

  def update_assignment(caller_id, assignment_id, body) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      completed_at =
        cond do
          Map.has_key?(body, "completedAt") -> body["completedAt"]
          body["isCompleted"] == true or body["columnId"] == "done" -> Time.now_iso()
          true -> nil
        end

      Db.query(
        "UPDATE anticeil_assignments SET column_id = COALESCE($1, column_id), title = COALESCE($2, title), description = COALESCE($3, description), priority = COALESCE($4, priority), due_date = COALESCE($5, due_date), completed_at = $6, updated_at = NOW() WHERE id = $7 AND (user_id = $8 OR assignee_id = $8)",
        [
          body["columnId"],
          body["title"],
          body["description"],
          body["priority"],
          body["dueDate"],
          to_db_time(completed_at),
          assignment_id,
          caller_id
        ]
      )

      KvParity.upsert_collection_kv(
        "colony_assignments_kv",
        %{"id" => assignment_id, "completedAt" => completed_at}
        |> then(&if(body["columnId"], do: Map.put(&1, "columnId", body["columnId"]), else: &1))
        |> then(&if(body["title"], do: Map.put(&1, "title", body["title"]), else: &1))
        |> then(
          &if(Map.has_key?(body, "description"),
            do: Map.put(&1, "description", body["description"]),
            else: &1
          )
        )
        |> then(&if(body["priority"], do: Map.put(&1, "priority", body["priority"]), else: &1))
        |> then(
          &if(Map.has_key?(body, "dueDate"),
            do: Map.put(&1, "dueDate", body["dueDate"]),
            else: &1
          )
        )
      )

      {:ok,
       %{success: true, id: assignment_id, columnId: body["columnId"], completedAt: completed_at}}
    end
  end

  def delete_assignment(caller_id, assignment_id) do
    Bootstrap.ensure_tables()

    if caller_id in [nil, ""] do
      {:error, 401, %{error: "UNAUTHORIZED"}}
    else
      Db.query(
        "DELETE FROM anticeil_assignments WHERE id = $1 AND (user_id = $2 OR assignee_id = $2)",
        [
          assignment_id,
          caller_id
        ]
      )

      KvParity.delete_collection_kv("colony_assignments_kv", assignment_id)
      {:ok, %{success: true, id: assignment_id}}
    end
  end

  defp map_assignment(r) do
    %{
      "id" => r["id"],
      "title" => r["title"],
      "description" => r["description"],
      "columnId" => r["column_id"],
      "channelId" => r["channel_id"],
      "channelName" => r["channel_name"],
      "hubId" => r["hub_id"],
      "hubName" => r["hub_name"],
      "assigneeId" => r["assignee_id"] || r["user_id"],
      "assigneeName" => r["assignee_name"] || "Member",
      "assigneeAvatar" => r["assignee_avatar"] || nil,
      "priority" => r["priority"],
      "dueDate" => r["due_date"],
      "tags" => parse_json(r["tags"], []),
      "completedAt" => Time.to_js_iso(r["completed_at"]),
      "createdAt" => Time.to_js_iso(r["created_at"])
    }
  end

  defp parse_json(nil, fallback), do: fallback

  defp parse_json(value, fallback) when is_binary(value) do
    case Jason.decode(value) do
      {:ok, decoded} -> decoded
      _ -> fallback
    end
  end

  defp parse_json(value, _fallback), do: value

  defp to_db_time(nil), do: nil
  defp to_db_time(%DateTime{} = value), do: value

  defp to_db_time(value) do
    case DateTime.from_iso8601(to_string(value)) do
      {:ok, dt, _} -> dt
      _ -> nil
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 5)
  end
end
