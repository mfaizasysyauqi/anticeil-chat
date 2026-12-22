defmodule Anticeil.Features.Mcp.Domain.McpTools do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Auth.Data.ApiKeys
  alias Anticeil.Features.Community.Engine.{Channels, Hubs, Messages, Social, Threads}
  alias Anticeil.Features.Community.Moderation.Messages, as: ModerationMessages
  alias Anticeil.Features.Memory.Data.Memories

  @default_limit 30
  @max_limit 100
  @max_content_chars 1200

  @scope_by_tool %{
    "anticeil_get_me" => "account:read",
    "anticeil_list_colonies" => "colonies:read",
    "anticeil_list_channels" => "colonies:read",
    "anticeil_get_messages" => "chat:read",
    "anticeil_list_threads" => "chat:read",
    "anticeil_get_thread" => "chat:read",
    "anticeil_list_friends" => "account:read",
    "anticeil_list_kanban" => "chat:read",
    "anticeil_search_memories" => "account:read",
    "anticeil_search_messages" => "chat:read"
  }

  def tools do
    [
      %{
        "name" => "anticeil_get_me",
        "title" => "Get connected account",
        "description" =>
          "Return the Anticeil account connected to this MCP session. Call this first when you need to know who you act as.",
        "inputSchema" => schema(%{}),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_list_colonies",
        "title" => "List colonies",
        "description" =>
          "List the Anticeil colonies (servers) the connected account belongs to, with id, name, role and member count. Use the id as colonyId in other tools.",
        "inputSchema" => schema(%{}),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_list_channels",
        "title" => "List channels",
        "description" =>
          "List channels inside one colony. Requires colonyId from anticeil_list_colonies.",
        "inputSchema" =>
          schema(
            %{
              "colonyId" => %{
                "type" => "string",
                "description" => "Colony id from anticeil_list_colonies."
              }
            },
            ["colonyId"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_get_messages",
        "title" => "Read channel messages",
        "description" =>
          "Read recent messages from a channel the connected account can access. Returns oldest to newest with sender and timestamp.",
        "inputSchema" =>
          schema(
            %{
              "channelId" => %{
                "type" => "string",
                "description" => "Channel id from anticeil_list_channels."
              },
              "limit" => %{
                "type" => "integer",
                "minimum" => 1,
                "maximum" => @max_limit,
                "description" => "Max messages to return (default #{@default_limit})."
              },
              "before" => %{
                "type" => "string",
                "description" => "ISO-8601 timestamp; return messages older than this."
              }
            },
            ["channelId"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_list_threads",
        "title" => "List channel threads",
        "description" =>
          "List threads in a channel, optionally filtered by name search. Requires channelId.",
        "inputSchema" =>
          schema(
            %{
              "channelId" => %{"type" => "string", "description" => "Channel id."},
              "search" => %{"type" => "string", "description" => "Optional thread name filter."}
            },
            ["channelId"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_get_thread",
        "title" => "Read thread messages",
        "description" =>
          "Read all messages of one thread. Requires threadId from anticeil_list_threads.",
        "inputSchema" =>
          schema(
            %{"threadId" => %{"type" => "string", "description" => "Thread id."}},
            ["threadId"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_list_friends",
        "title" => "List friends",
        "description" =>
          "List friends of the connected Anticeil account with id, name, username and presence status.",
        "inputSchema" => schema(%{}),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_list_kanban",
        "title" => "Read channel Kanban",
        "description" =>
          "Read Kanban cards from a channel the connected account can access. Requires channelId from anticeil_list_channels.",
        "inputSchema" =>
          schema(
            %{"channelId" => %{"type" => "string", "description" => "Channel id."}},
            ["channelId"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_search_memories",
        "title" => "Search memories",
        "description" =>
          "Search the connected account's saved Atlas memories by text. Pinned memories are returned first.",
        "inputSchema" =>
          schema(%{
            "query" => %{
              "type" => "string",
              "description" => "Text to match (case-insensitive)."
            },
            "limit" => %{
              "type" => "integer",
              "minimum" => 1,
              "maximum" => @max_limit,
              "description" => "Max memories to return (default #{@default_limit})."
            }
          }),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_search_messages",
        "title" => "Search messages",
        "description" =>
          "Search message text across channels the connected account can access. Optionally narrow by colonyId or channelId. Returns newest matches first.",
        "inputSchema" =>
          schema(
            %{
              "query" => %{
                "type" => "string",
                "description" => "Text to search for (case-insensitive)."
              },
              "colonyId" => %{
                "type" => "string",
                "description" => "Optional colony id to narrow the search."
              },
              "channelId" => %{
                "type" => "string",
                "description" => "Optional channel id to search a single channel."
              },
              "limit" => %{
                "type" => "integer",
                "minimum" => 1,
                "maximum" => @max_limit,
                "description" => "Max messages to return (default #{@default_limit})."
              }
            },
            ["query"]
          ),
        "annotations" => annotations()
      }
    ]
    |> Enum.map(&Map.put(&1, "requiredScope", required_scope(&1["name"])))
  end

  def list(principal \\ %{}) do
    tools()
    |> Enum.filter(&ApiKeys.has_scope?(principal, &1["requiredScope"]))
    |> Enum.map(&Map.drop(&1, ["requiredScope"]))
  end

  defp required_scope(name), do: Map.get(@scope_by_tool, name, "*")

  def call(name, args, principal) do
    args = if is_map(args), do: args, else: %{}
    user_id = to_string(principal["id"] || principal["sub"] || "")
    tool_name = to_string(name)
    scope = required_scope(tool_name)

    if ApiKeys.has_scope?(principal, scope) do
      dispatch(tool_name, args, user_id, principal)
    else
      {:error, "API key ini tidak punya akses #{scope}."}
    end
  end

  defp dispatch(name, args, user_id, principal) do
    case name do
      "anticeil_get_me" -> get_me(principal)
      "anticeil_list_colonies" -> list_colonies(user_id)
      "anticeil_list_channels" -> list_channels(user_id, args)
      "anticeil_get_messages" -> get_messages(user_id, args)
      "anticeil_list_threads" -> list_threads(user_id, args)
      "anticeil_get_thread" -> get_thread(user_id, args)
      "anticeil_list_friends" -> list_friends(user_id)
      "anticeil_list_kanban" -> list_kanban(user_id, args)
      "anticeil_search_memories" -> search_memories(user_id, args)
      "anticeil_search_messages" -> search_messages(user_id, args)
      other -> {:error, "Unknown tool: #{other}"}
    end
  end

  defp get_me(principal) do
    ok(%{
      "id" => principal["id"],
      "email" => principal["email"],
      "platformRole" => principal["platformRole"]
    })
  end

  defp list_colonies(user_id) do
    colonies =
      user_id
      |> Hubs.get_hubs(nil)
      |> List.wrap()
      |> Enum.filter(&is_map/1)
      |> Enum.map(fn hub ->
        %{
          "id" => hub["id"],
          "name" => hub["name"],
          "role" => hub["role"],
          "membersCount" => hub["membersCount"],
          "description" => hub["description"]
        }
      end)

    ok(%{"colonies" => colonies})
  end

  defp list_channels(user_id, args) do
    colony_id = trimmed(args["colonyId"])

    with :ok <- authorize_colony(user_id, colony_id) do
      channels =
        colony_id
        |> Channels.get_channels()
        |> List.wrap()
        |> Enum.filter(&is_map/1)
        |> Enum.map(fn channel ->
          %{
            "id" => channel["id"],
            "name" => channel["name"],
            "type" => channel["type"],
            "colonyId" => channel["hubId"] || channel["hub_id"] || colony_id
          }
        end)

      ok(%{"colonyId" => colony_id, "channels" => channels})
    end
  end

  defp get_messages(user_id, args) do
    channel_id = trimmed(args["channelId"])

    with :ok <- require_field(channel_id, "channelId") do
      query =
        %{}
        |> put_if("limit", clamp_limit(args["limit"]))
        |> put_if("before", trimmed(args["before"]))

      case Messages.get_messages(user_id, channel_id, %{}, query) do
        {:ok, messages} ->
          ok(%{
            "channelId" => channel_id,
            "messages" => messages |> List.wrap() |> Enum.map(&normalize_message/1)
          })

        {:error, status, detail} ->
          {:error, "Gagal membaca pesan (#{status}): #{detail_text(detail)}"}
      end
    end
  end

  defp list_threads(user_id, args) do
    channel_id = trimmed(args["channelId"])

    with :ok <- require_field(channel_id, "channelId") do
      case Threads.get_threads(user_id, channel_id, trimmed(args["search"])) do
        {:ok, threads} ->
          ok(%{
            "channelId" => channel_id,
            "threads" => threads |> List.wrap() |> Enum.map(&normalize_thread/1)
          })

        {:error, status, detail} ->
          {:error, "Gagal membaca thread (#{status}): #{detail_text(detail)}"}
      end
    end
  end

  defp get_thread(user_id, args) do
    thread_id = trimmed(args["threadId"])

    with :ok <- require_field(thread_id, "threadId") do
      case Threads.get_thread_messages(user_id, thread_id) do
        {:ok, messages} ->
          ok(%{
            "threadId" => thread_id,
            "messages" => messages |> List.wrap() |> Enum.map(&normalize_message/1)
          })

        {:error, status, detail} ->
          {:error, "Gagal membaca thread (#{status}): #{detail_text(detail)}"}
      end
    end
  end

  defp list_friends(user_id) do
    {:ok, friends} = Social.get_friends(user_id)

    normalized =
      friends
      |> List.wrap()
      |> Enum.filter(&is_map/1)
      |> Enum.map(fn friend ->
        %{
          "id" => friend["id"],
          "name" => pick(friend, ["name", "displayName", "real_name"], ""),
          "username" => pick(friend, ["username", "handle"], ""),
          "status" => friend["status"]
        }
      end)

    ok(%{"friends" => normalized})
  end

  defp list_kanban(user_id, args) do
    channel_id = trimmed(args["channelId"])

    with :ok <- require_field(channel_id, "channelId") do
      case ModerationMessages.verify_channel_access(user_id, channel_id) do
        %{ok: false} = access ->
          {:error, to_string(access[:message] || "Tidak punya akses ke channel ini.")}

        _ ->
          cards =
            case Kv.get("channel_kanban_#{channel_id}", []) do
              list when is_list(list) -> Enum.take(list, @max_limit)
              _ -> []
            end

          ok(%{"channelId" => channel_id, "cards" => cards})
      end
    end
  end

  defp search_memories(user_id, args) do
    query = trimmed(args["query"]) |> String.downcase()
    limit = clamp_limit(args["limit"])

    memories =
      user_id
      |> Memories.list()
      |> List.wrap()
      |> Enum.filter(fn memory ->
        content = to_string(memory[:content] || memory["content"] || "")
        query == "" or String.contains?(String.downcase(content), query)
      end)
      |> Enum.take(limit)
      |> Enum.map(fn memory ->
        %{
          "id" => memory[:id] || memory["id"],
          "content" => truncate(memory[:content] || memory["content"] || ""),
          "pinned" => memory[:pinned] == true,
          "updatedAt" => memory[:updatedAt] || memory["updatedAt"]
        }
      end)

    ok(%{"memories" => memories})
  end

  defp search_messages(user_id, args) do
    query = trimmed(args["query"])
    limit = clamp_limit(args["limit"])

    with :ok <- require_field(query, "query"),
         {:ok, channel_ids} <- resolve_channel_ids(user_id, args) do
      if channel_ids == [] do
        ok(%{"query" => query, "messages" => []})
      else
        sql = """
        SELECT m.id, m.channel_id, m.sender_id, m.sender_name, m.content, m.created_at
        FROM anticeil_community_messages m
        WHERE m.channel_id = ANY($1::text[])
          AND m.content ILIKE $2
          AND NOT EXISTS (
            SELECT 1 FROM anticeil_message_hides mh
            WHERE mh.message_id = m.id AND mh.user_id = $3
          )
        ORDER BY m.created_at DESC
        LIMIT $4
        """

        case Db.query(sql, [channel_ids, "%" <> escape_like(query) <> "%", user_id, limit]) do
          {:ok, rows} ->
            messages =
              Enum.map(rows, fn row ->
                %{
                  "id" => row["id"],
                  "channelId" => row["channel_id"],
                  "senderId" => row["sender_id"],
                  "senderName" => row["sender_name"],
                  "content" => truncate(row["content"]),
                  "createdAt" => row["created_at"]
                }
              end)

            ok(%{"query" => query, "messages" => messages})

          {:error, _error} ->
            {:error, "Gagal mencari pesan."}
        end
      end
    end
  end

  defp resolve_channel_ids(user_id, args) do
    channel_id = trimmed(args["channelId"])
    colony_id = trimmed(args["colonyId"])

    cond do
      channel_id != "" ->
        case ModerationMessages.verify_channel_access(user_id, channel_id) do
          %{ok: false} = access ->
            {:error, to_string(access[:message] || "Tidak punya akses ke channel ini.")}

          _ ->
            {:ok, [channel_id]}
        end

      colony_id != "" ->
        with :ok <- authorize_colony(user_id, colony_id) do
          {:ok, channel_ids_of(colony_id)}
        end

      true ->
        ids =
          user_id
          |> Hubs.get_hubs(nil)
          |> List.wrap()
          |> Enum.filter(&is_map/1)
          |> Enum.map(& &1["id"])
          |> Enum.reject(&(&1 in [nil, ""]))
          |> Enum.flat_map(&channel_ids_of/1)
          |> Enum.uniq()

        {:ok, ids}
    end
  end

  defp channel_ids_of(colony_id) do
    colony_id
    |> Channels.get_channels()
    |> List.wrap()
    |> Enum.filter(&is_map/1)
    |> Enum.map(& &1["id"])
    |> Enum.reject(&(&1 in [nil, ""]))
  end

  defp escape_like(value) do
    value
    |> String.replace("\\", "\\\\")
    |> String.replace("%", "\\%")
    |> String.replace("_", "\\_")
  end

  defp authorize_colony(_user_id, ""), do: {:error, "colonyId wajib diisi."}

  defp authorize_colony(user_id, colony_id) do
    allowed =
      user_id
      |> Hubs.get_hubs(nil)
      |> List.wrap()
      |> Enum.any?(&(is_map(&1) and &1["id"] == colony_id))

    if allowed do
      :ok
    else
      {:error, "Colony tidak ditemukan atau kamu bukan anggotanya."}
    end
  end

  defp require_field("", field), do: {:error, "#{field} wajib diisi."}
  defp require_field(_value, _field), do: :ok

  defp normalize_message(message) when is_map(message) do
    %{
      "id" => message["id"],
      "senderId" => pick(message, ["senderId", "sender_id", "userId", "user_id"]),
      "senderName" => pick(message, ["senderName", "sender_name", "username", "author"]),
      "content" => truncate(pick(message, ["content", "text"], "")),
      "createdAt" => pick(message, ["createdAt", "created_at"])
    }
  end

  defp normalize_message(message), do: message

  defp normalize_thread(thread) when is_map(thread) do
    %{
      "id" => thread["id"],
      "name" => thread["name"],
      "messageCount" => pick(thread, ["messageCount", "message_count", "count"]),
      "lastMessageAt" => pick(thread, ["lastMessageAt", "last_message_at"])
    }
  end

  defp normalize_thread(thread), do: thread

  defp ok(payload) do
    {:ok,
     %{
       "content" => [%{"type" => "text", "text" => Jason.encode!(payload, pretty: true)}],
       "structuredContent" => payload,
       "isError" => false
     }}
  end

  defp annotations do
    %{"readOnlyHint" => true, "destructiveHint" => false, "openWorldHint" => false}
  end

  defp schema(properties, required \\ []) do
    %{
      "type" => "object",
      "properties" => properties,
      "required" => required,
      "additionalProperties" => false
    }
  end

  defp clamp_limit(value) do
    case Integer.parse(to_string(value || "")) do
      {limit, _} when limit > 0 -> limit |> min(@max_limit)
      _ -> @default_limit
    end
  end

  defp put_if(map, _key, ""), do: map
  defp put_if(map, _key, nil), do: map
  defp put_if(map, key, value), do: Map.put(map, key, value)

  defp trimmed(value) do
    value |> to_string() |> String.trim()
  end

  defp pick(map, keys, default \\ nil) do
    Enum.find_value(keys, default, fn key ->
      case map[key] do
        nil -> nil
        "" -> nil
        value -> value
      end
    end)
  end

  defp truncate(value) do
    text = to_string(value || "")

    if String.length(text) > @max_content_chars,
      do: String.slice(text, 0, @max_content_chars) <> "...",
      else: text
  end

  defp detail_text(detail) do
    if is_map(detail) do
      to_string(
        detail[:message] || detail["message"] || detail[:error] || detail["error"] ||
          Jason.encode!(detail)
      )
    else
      to_string(detail)
    end
  end
end
