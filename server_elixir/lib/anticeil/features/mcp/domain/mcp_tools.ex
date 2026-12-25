defmodule Anticeil.Features.Mcp.Domain.McpTools do
  alias Anticeil.Core.{Db, Kv}
  alias Anticeil.Features.Auth.Data.ApiKeys

  alias Anticeil.Features.Community.Engine.{
    Channels,
    Hubs,
    MessageCreate,
    Messages,
    Social,
    Threads
  }

  alias Anticeil.Features.Community.Moderation.Messages, as: ModerationMessages

  alias Anticeil.Features.Connectors.Data.{
    CalendarEvents,
    DocsApi,
    DriveFiles,
    GmailApi,
    NotionPages,
    SheetsApi,
    SlidesApi,
    YouTubeApi
  }

  alias Anticeil.Features.Connectors.Domain.Errors.GithubError
  alias Anticeil.Features.Connectors.Domain.UseCases.RunGithubMcpAction
  alias Anticeil.Features.Memory.Data.Memories
  alias Anticeil.Features.Notetaker.Data.MeetingNotes

  @default_limit 30
  @max_limit 100
  @max_content_chars 1200
  @github_read_actions ~w(list_repos search_code get_file_contents list_issues list_pull_requests)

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
    "anticeil_search_messages" => "chat:read",
    "anticeil_gmail_search" => "connectors:read",
    "anticeil_gmail_get_message" => "connectors:read",
    "anticeil_gmail_list_labels" => "connectors:read",
    "anticeil_drive_search" => "connectors:read",
    "anticeil_drive_read_file" => "connectors:read",
    "anticeil_drive_list_files" => "connectors:read",
    "anticeil_calendar_list_events" => "connectors:read",
    "anticeil_calendar_get_event" => "connectors:read",
    "anticeil_youtube_search" => "connectors:read",
    "anticeil_youtube_video_stats" => "connectors:read",
    "anticeil_notion_search" => "connectors:read",
    "anticeil_notion_get_page" => "connectors:read",
    "anticeil_notion_list_comments" => "connectors:read",
    "anticeil_sheets_get" => "connectors:read",
    "anticeil_sheets_read_range" => "connectors:read",
    "anticeil_docs_get" => "connectors:read",
    "anticeil_slides_get" => "connectors:read",
    "anticeil_send_message" => "chat:write",
    "anticeil_send_thread_message" => "chat:write",
    "anticeil_github_read" => "connectors:read",
    "anticeil_github_create_issue" => "connectors:write",
    "anticeil_notes_search" => "notes:read",
    "anticeil_notes_get" => "notes:read",
    "anticeil_notes_create" => "notes:write"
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
      },
      connector_tool(
        "anticeil_gmail_search",
        "Search Gmail",
        "Search Gmail messages of the connected account.",
        %{
          "query" => string_prop("Gmail search query, e.g. from:someone@example.com is:unread."),
          "maxResults" => limit_prop()
        }
      ),
      connector_tool(
        "anticeil_gmail_get_message",
        "Read Gmail message",
        "Read one Gmail message by id.",
        %{
          "messageId" => string_prop("Message id from anticeil_gmail_search.")
        },
        ["messageId"]
      ),
      connector_tool(
        "anticeil_gmail_list_labels",
        "List Gmail labels",
        "List Gmail labels of the connected account.",
        %{}
      ),
      connector_tool(
        "anticeil_drive_search",
        "Search Drive",
        "Search Google Drive files of the connected account.",
        %{
          "query" => string_prop("File name or text to search."),
          "maxResults" => limit_prop()
        }
      ),
      connector_tool(
        "anticeil_drive_read_file",
        "Read Drive file",
        "Read the content of one Google Drive file by id.",
        %{
          "fileId" =>
            string_prop("File id from anticeil_drive_search or anticeil_drive_list_files.")
        },
        ["fileId"]
      ),
      connector_tool(
        "anticeil_drive_list_files",
        "List Drive files",
        "List recent Google Drive files of the connected account.",
        %{
          "maxResults" => limit_prop()
        }
      ),
      connector_tool(
        "anticeil_calendar_list_events",
        "List calendar events",
        "List Google Calendar events, optionally within a time range (ISO-8601).",
        %{
          "timeMin" => string_prop("Start of range, ISO-8601."),
          "timeMax" => string_prop("End of range, ISO-8601."),
          "maxResults" => limit_prop()
        }
      ),
      connector_tool(
        "anticeil_calendar_get_event",
        "Read calendar event",
        "Read one Google Calendar event by id.",
        %{
          "eventId" => string_prop("Event id from anticeil_calendar_list_events.")
        },
        ["eventId"]
      ),
      connector_tool(
        "anticeil_youtube_search",
        "Search YouTube",
        "Search YouTube videos.",
        %{
          "query" => string_prop("Search query."),
          "maxResults" => limit_prop()
        },
        ["query"]
      ),
      connector_tool(
        "anticeil_youtube_video_stats",
        "YouTube video stats",
        "Get statistics for YouTube videos.",
        %{
          "videoIds" => string_prop("Comma-separated video ids.")
        },
        ["videoIds"]
      ),
      connector_tool(
        "anticeil_notion_search",
        "Search Notion",
        "Search Notion pages of the connected account.",
        %{"query" => string_prop("Text to search.")}
      ),
      connector_tool(
        "anticeil_notion_get_page",
        "Read Notion page",
        "Read one Notion page by id.",
        %{"pageId" => string_prop("Page id from anticeil_notion_search.")},
        ["pageId"]
      ),
      connector_tool(
        "anticeil_notion_list_comments",
        "List Notion comments",
        "List comments on a Notion page.",
        %{"pageId" => string_prop("Page id.")},
        ["pageId"]
      ),
      connector_tool(
        "anticeil_sheets_get",
        "Get spreadsheet",
        "Read spreadsheet metadata by id.",
        %{"spreadsheetId" => string_prop("Spreadsheet id.")},
        ["spreadsheetId"]
      ),
      connector_tool(
        "anticeil_sheets_read_range",
        "Read spreadsheet range",
        "Read values from a spreadsheet range.",
        %{
          "spreadsheetId" => string_prop("Spreadsheet id."),
          "range" => string_prop("A1 notation range, e.g. Sheet1!A1:C10.")
        },
        ["spreadsheetId", "range"]
      ),
      connector_tool(
        "anticeil_docs_get",
        "Read Google Doc",
        "Read one Google Docs document by id.",
        %{"documentId" => string_prop("Document id.")},
        ["documentId"]
      ),
      connector_tool(
        "anticeil_slides_get",
        "Read Google Slides",
        "Read one Google Slides presentation by id.",
        %{"presentationId" => string_prop("Presentation id.")},
        ["presentationId"]
      ),
      %{
        "name" => "anticeil_send_message",
        "title" => "Send channel message",
        "description" =>
          "Send a message to an Anticeil channel as the connected account. Only call after the user explicitly confirmed the destination channel and the exact message text.",
        "inputSchema" =>
          schema(
            %{
              "channelId" => %{"type" => "string", "description" => "Channel id."},
              "content" => %{"type" => "string", "description" => "Message text."},
              "replyToId" => %{
                "type" => "string",
                "description" => "Optional message id to reply to."
              }
            },
            ["channelId", "content"]
          ),
        "annotations" => write_annotations()
      },
      %{
        "name" => "anticeil_send_thread_message",
        "title" => "Send thread message",
        "description" =>
          "Send a message to an Anticeil thread as the connected account. Only call after the user explicitly confirmed the thread and the exact message text.",
        "inputSchema" =>
          schema(
            %{
              "threadId" => %{"type" => "string", "description" => "Thread id."},
              "content" => %{"type" => "string", "description" => "Message text."}
            },
            ["threadId", "content"]
          ),
        "annotations" => write_annotations()
      },
      %{
        "name" => "anticeil_github_read",
        "title" => "Read GitHub",
        "description" =>
          "Read repositories, code, issues and pull requests of the connected GitHub account. Requires the GitHub app to be connected in Anticeil.",
        "inputSchema" =>
          schema(
            %{
              "action" => %{
                "type" => "string",
                "enum" => @github_read_actions,
                "description" => "Read action to run."
              },
              "owner" => %{
                "type" => "string",
                "description" => "Repo owner (required except list_repos)."
              },
              "repo" => %{
                "type" => "string",
                "description" => "Repo name (required except list_repos)."
              },
              "path" => %{
                "type" => "string",
                "description" => "File path for get_file_contents."
              },
              "query" => %{"type" => "string", "description" => "Search text for search_code."}
            },
            ["action"]
          ),
        "annotations" => annotations()
      },
      %{
        "name" => "anticeil_github_create_issue",
        "title" => "Create GitHub issue",
        "description" =>
          "Create an issue in a GitHub repository as the connected account. Only call after the user confirmed the repo, title and body.",
        "inputSchema" =>
          schema(
            %{
              "owner" => %{"type" => "string", "description" => "Repo owner."},
              "repo" => %{"type" => "string", "description" => "Repo name."},
              "title" => %{"type" => "string", "description" => "Issue title."},
              "body" => %{"type" => "string", "description" => "Issue body."}
            },
            ["owner", "repo", "title"]
          ),
        "annotations" => write_annotations()
      },
      read_tool(
        "anticeil_notes_search",
        "Search meeting notes",
        "Search the connected account's meeting notes by text in title, summary or transcript. Returns newest first.",
        %{
          "query" => %{
            "type" => "string",
            "description" => "Text to match (case-insensitive). Empty returns the newest notes."
          },
          "limit" => %{
            "type" => "integer",
            "minimum" => 1,
            "maximum" => 40,
            "description" => "Max notes to return (default 10)."
          }
        }
      ),
      read_tool(
        "anticeil_notes_get",
        "Read meeting note",
        "Read one meeting note with summary, decisions, action items and optional transcript.",
        %{
          "meetingId" => %{
            "type" => "string",
            "description" => "Note id from anticeil_notes_search."
          },
          "includeTranscript" => %{
            "type" => "boolean",
            "description" => "Include transcript segments."
          }
        },
        ["meetingId"]
      ),
      %{
        "name" => "anticeil_notes_create",
        "title" => "Create meeting note",
        "description" =>
          "Create a meeting note in the connected account. Use blocks for free-form content (paragraph, heading, checklist, code, quote, divider).",
        "inputSchema" =>
          schema(
            %{
              "title" => %{"type" => "string", "description" => "Note title."},
              "summary" => %{"type" => "string", "description" => "Short summary."},
              "blocks" => %{
                "type" => "array",
                "description" => "Optional content blocks.",
                "items" => %{
                  "type" => "object",
                  "properties" => %{
                    "type" => %{
                      "type" => "string",
                      "enum" => ["paragraph", "heading", "checklist", "code", "quote", "divider"]
                    },
                    "text" => %{"type" => "string"},
                    "checked" => %{"type" => "boolean"}
                  },
                  "required" => ["text"]
                }
              }
            },
            ["title"]
          ),
        "annotations" => write_annotations()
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
      "anticeil_get_messages" -> get_messages(user_id, args, principal)
      "anticeil_list_threads" -> list_threads(user_id, args, principal)
      "anticeil_get_thread" -> get_thread(user_id, args, principal)
      "anticeil_list_friends" -> list_friends(user_id)
      "anticeil_list_kanban" -> list_kanban(user_id, args)
      "anticeil_search_memories" -> search_memories(user_id, args)
      "anticeil_search_messages" -> search_messages(user_id, args, principal)
      "anticeil_gmail_search" -> gmail_search(user_id, args)
      "anticeil_gmail_get_message" -> gmail_get_message(user_id, args)
      "anticeil_gmail_list_labels" -> gmail_list_labels(user_id)
      "anticeil_drive_search" -> drive_search(user_id, args)
      "anticeil_drive_read_file" -> drive_read_file(user_id, args)
      "anticeil_drive_list_files" -> drive_list_files(user_id, args)
      "anticeil_calendar_list_events" -> calendar_list_events(user_id, args)
      "anticeil_calendar_get_event" -> calendar_get_event(user_id, args)
      "anticeil_youtube_search" -> youtube_search(user_id, args)
      "anticeil_youtube_video_stats" -> youtube_video_stats(user_id, args)
      "anticeil_notion_search" -> notion_search(user_id, args)
      "anticeil_notion_get_page" -> notion_get_page(user_id, args)
      "anticeil_notion_list_comments" -> notion_list_comments(user_id, args)
      "anticeil_sheets_get" -> sheets_get(user_id, args)
      "anticeil_sheets_read_range" -> sheets_read_range(user_id, args)
      "anticeil_docs_get" -> docs_get(user_id, args)
      "anticeil_slides_get" -> slides_get(user_id, args)
      "anticeil_send_message" -> send_message(user_id, args, principal)
      "anticeil_send_thread_message" -> send_thread_message(user_id, args, principal)
      "anticeil_github_read" -> github_read(user_id, args)
      "anticeil_github_create_issue" -> github_create_issue(user_id, args)
      "anticeil_notes_search" -> notes_search(user_id, args)
      "anticeil_notes_get" -> notes_get(user_id, args)
      "anticeil_notes_create" -> notes_create(user_id, args)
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

  defp get_messages(user_id, args, principal) do
    channel_id = trimmed(args["channelId"])

    with :ok <- require_field(channel_id, "channelId"),
         :ok <- require_dm_scope(principal, channel_id, "dm:read") do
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

  defp list_threads(user_id, args, principal) do
    channel_id = trimmed(args["channelId"])

    with :ok <- require_field(channel_id, "channelId"),
         :ok <- require_dm_scope(principal, channel_id, "dm:read") do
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

  defp get_thread(user_id, args, principal) do
    thread_id = trimmed(args["threadId"])

    with :ok <- require_field(thread_id, "threadId"),
         :ok <- require_dm_scope(principal, thread_channel_id(thread_id), "dm:read") do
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

  defp search_messages(user_id, args, principal) do
    query = trimmed(args["query"])
    limit = clamp_limit(args["limit"])

    with :ok <- require_field(query, "query"),
         {:ok, channel_ids} <- resolve_channel_ids(user_id, args, principal) do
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

  defp resolve_channel_ids(user_id, args, principal) do
    case resolve_channel_ids(user_id, args) do
      {:ok, ids} -> {:ok, filter_dm_channels(ids, principal)}
      error -> error
    end
  end

  defp filter_dm_channels(ids, principal) do
    if ApiKeys.has_scope?(principal, "dm:read") do
      ids
    else
      Enum.reject(ids, &String.starts_with?(&1, ["dm-", "gdm-"]))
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

  defp gmail_search(user_id, args) do
    connector_result(
      "Gmail",
      GmailApi.list_messages(user_id, connector_params(args, ["query", "maxResults"]))
    )
  end

  defp gmail_get_message(user_id, args) do
    with :ok <- require_field(trimmed(args["messageId"]), "messageId") do
      connector_result("Gmail", GmailApi.get_message(user_id, args["messageId"]))
    end
  end

  defp gmail_list_labels(user_id), do: connector_result("Gmail", GmailApi.list_labels(user_id))

  defp drive_search(user_id, args) do
    connector_result(
      "Drive",
      DriveFiles.search_files(user_id, connector_params(args, ["query", "maxResults"]))
    )
  end

  defp drive_read_file(user_id, args) do
    with :ok <- require_field(trimmed(args["fileId"]), "fileId") do
      connector_result("Drive", DriveFiles.read_file(user_id, args["fileId"]))
    end
  end

  defp drive_list_files(user_id, args) do
    connector_result(
      "Drive",
      DriveFiles.list_files(user_id, connector_params(args, ["maxResults"]))
    )
  end

  defp calendar_list_events(user_id, args) do
    connector_result(
      "Calendar",
      CalendarEvents.list_events(
        user_id,
        connector_params(args, ["timeMin", "timeMax", "maxResults"])
      )
    )
  end

  defp calendar_get_event(user_id, args) do
    with :ok <- require_field(trimmed(args["eventId"]), "eventId") do
      connector_result("Calendar", CalendarEvents.get_event(user_id, args["eventId"]))
    end
  end

  defp youtube_search(user_id, args) do
    query = trimmed(args["query"])

    with :ok <- require_field(query, "query") do
      connector_result(
        "YouTube",
        YouTubeApi.search_videos(user_id, query, connector_params(args, ["maxResults"]))
      )
    end
  end

  defp youtube_video_stats(user_id, args) do
    video_ids = trimmed(args["videoIds"])

    with :ok <- require_field(video_ids, "videoIds") do
      connector_result("YouTube", YouTubeApi.video_stats(user_id, video_ids))
    end
  end

  defp notion_search(user_id, args) do
    with :ok <- require_field(trimmed(args["query"]), "query") do
      connector_result("Notion", NotionPages.search(user_id, args["query"]))
    end
  end

  defp notion_get_page(user_id, args) do
    with :ok <- require_field(trimmed(args["pageId"]), "pageId") do
      connector_result("Notion", NotionPages.get_page(user_id, args["pageId"]))
    end
  end

  defp notion_list_comments(user_id, args) do
    with :ok <- require_field(trimmed(args["pageId"]), "pageId") do
      connector_result("Notion", NotionPages.list_comments(user_id, args["pageId"]))
    end
  end

  defp sheets_get(user_id, args) do
    with :ok <- require_field(trimmed(args["spreadsheetId"]), "spreadsheetId") do
      connector_result("Sheets", SheetsApi.get_spreadsheet(user_id, args["spreadsheetId"]))
    end
  end

  defp sheets_read_range(user_id, args) do
    with :ok <- require_field(trimmed(args["spreadsheetId"]), "spreadsheetId"),
         :ok <- require_field(trimmed(args["range"]), "range") do
      connector_result(
        "Sheets",
        SheetsApi.read_range(user_id, connector_params(args, ["spreadsheetId", "range"]))
      )
    end
  end

  defp docs_get(user_id, args) do
    with :ok <- require_field(trimmed(args["documentId"]), "documentId") do
      connector_result("Docs", DocsApi.get_document(user_id, args["documentId"]))
    end
  end

  defp slides_get(user_id, args) do
    with :ok <- require_field(trimmed(args["presentationId"]), "presentationId") do
      connector_result("Slides", SlidesApi.get_presentation(user_id, args["presentationId"]))
    end
  end

  defp send_message(user_id, args, principal) do
    channel_id = trimmed(args["channelId"])
    content = args["content"] |> to_string() |> String.trim()

    with :ok <- require_field(channel_id, "channelId"),
         :ok <- require_field(content, "content"),
         :ok <- require_dm_scope(principal, channel_id, "dm:write") do
      body = %{"content" => content} |> put_if("replyToId", trimmed(args["replyToId"]))

      case MessageCreate.create_message(user_id, channel_id, body, %{"id" => user_id}) do
        {:ok, message} ->
          ok(%{
            "channelId" => channel_id,
            "messageId" => field(message, "id"),
            "createdAt" => field(message, "createdAt")
          })

        {:error, status, detail} ->
          {:error, "Gagal mengirim pesan (#{status}): #{detail_text(detail)}"}
      end
    end
  end

  defp send_thread_message(user_id, args, principal) do
    thread_id = trimmed(args["threadId"])
    content = args["content"] |> to_string() |> String.trim()

    with :ok <- require_field(thread_id, "threadId"),
         :ok <- require_field(content, "content"),
         :ok <- require_dm_scope(principal, thread_channel_id(thread_id), "dm:write") do
      case Threads.send_thread_message(user_id, thread_id, %{"content" => content}) do
        {:ok, message} ->
          ok(%{"threadId" => thread_id, "messageId" => field(message, "id")})

        {:error, status, detail} ->
          {:error, "Gagal mengirim pesan thread (#{status}): #{detail_text(detail)}"}
      end
    end
  end

  defp github_read(user_id, args) do
    action = trimmed(args["action"])

    with :ok <- require_field(action, "action"),
         :ok <- github_read_action(action),
         {:ok, token} <- github_token(user_id) do
      github_result(
        action,
        RunGithubMcpAction.execute(token, %{
          "action" => action,
          "owner" => args["owner"],
          "repo" => args["repo"],
          "path" => args["path"],
          "query" => args["query"]
        })
      )
    end
  end

  defp github_create_issue(user_id, args) do
    owner = trimmed(args["owner"])
    repo = trimmed(args["repo"])
    title = trimmed(args["title"])

    with :ok <- require_field(owner, "owner"),
         :ok <- require_field(repo, "repo"),
         :ok <- require_field(title, "title"),
         {:ok, token} <- github_token(user_id) do
      github_result(
        "create_issue",
        RunGithubMcpAction.execute(token, %{
          "action" => "create_issue",
          "owner" => owner,
          "repo" => repo,
          "title" => title,
          "body" => to_string(args["body"] || "")
        })
      )
    end
  end

  defp github_read_action(action) do
    if action in @github_read_actions,
      do: :ok,
      else: {:error, "Action tidak didukung di tool baca: #{action}"}
  end

  defp github_token(user_id) do
    case Kv.get("github_connector_#{user_id}", nil) do
      %{"accessToken" => token} when is_binary(token) and token != "" -> {:ok, token}
      _ -> {:error, "Akun GitHub belum terhubung. Hubungkan di Settings → Apps."}
    end
  end

  defp github_result(action, {:ok, data}), do: ok(%{"action" => action, "data" => data})

  defp github_result(_action, {:error, %GithubError{} = error}),
    do: {:error, error.message || "GitHub gagal."}

  defp github_result(_action, {:error, reason}), do: {:error, "GitHub gagal: #{inspect(reason)}"}

  defp notes_search(user_id, args) do
    notes =
      user_id
      |> MeetingNotes.search(args["query"], args["limit"])
      |> Enum.map(fn note ->
        %{
          "id" => note["id"],
          "title" => note["title"],
          "summary" => truncate(note_summary(note)),
          "createdAt" => note["createdAt"]
        }
      end)

    ok(%{"notes" => notes})
  end

  defp notes_create(user_id, args) do
    title = trimmed(args["title"])

    with :ok <- require_field(title, "title") do
      id =
        "note_#{System.system_time(:millisecond)}_#{:crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower)}"

      notes = %{
        "summary" => to_string(args["summary"] || ""),
        "topics" => [],
        "decisions" => [],
        "actionItems" => [],
        "openQuestions" => [],
        "blocks" => normalize_blocks(args["blocks"])
      }

      case MeetingNotes.upsert(user_id, %{
             "id" => id,
             "title" => title,
             "notes" => notes,
             "notesStatus" => "idle"
           }) do
        {:ok, note} ->
          ok(%{"id" => note["id"], "title" => note["title"], "version" => note["version"]})

        {:error, message} ->
          {:error, to_string(message)}
      end
    end
  end

  defp normalize_blocks(raw) when is_list(raw) do
    allowed = ~w(paragraph heading checklist code quote divider)

    raw
    |> Enum.filter(&is_map/1)
    |> Enum.take(50)
    |> Enum.with_index()
    |> Enum.map(fn {block, index} ->
      type = to_string(block["type"] || "paragraph")

      %{
        "id" => "blk_#{index}_#{:crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower)}",
        "type" => if(type in allowed, do: type, else: "paragraph"),
        "text" => to_string(block["text"] || ""),
        "checked" => block["checked"] == true
      }
    end)
  end

  defp normalize_blocks(_raw), do: []

  defp notes_get(user_id, args) do
    meeting_id = trimmed(args["meetingId"])

    with :ok <- require_field(meeting_id, "meetingId") do
      case MeetingNotes.get(user_id, meeting_id) do
        nil ->
          {:error, "Catatan meeting tidak ditemukan."}

        note ->
          notes = if is_map(note["notes"]), do: note["notes"], else: %{}

          ok(%{
            "id" => note["id"],
            "title" => note["title"],
            "createdAt" => note["createdAt"],
            "summary" => notes["summary"],
            "topics" => notes["topics"] || [],
            "decisions" => notes["decisions"] || [],
            "actionItems" => notes["actionItems"] || [],
            "openQuestions" => notes["openQuestions"] || [],
            "transcript" =>
              if(args["includeTranscript"] == true, do: transcript(note["segments"]), else: nil)
          })
      end
    end
  end

  defp note_summary(note) do
    notes = note["notes"]
    if is_map(notes), do: to_string(notes["summary"] || ""), else: ""
  end

  defp transcript(segments) when is_list(segments) do
    Enum.map(segments, fn segment ->
      %{"offsetMs" => segment["offsetMs"], "text" => truncate(segment["text"])}
    end)
  end

  defp transcript(_segments), do: []

  defp connector_params(args, keys) do
    keys
    |> Enum.map(fn key -> {key, args[key]} end)
    |> Enum.reject(fn {_key, value} -> value in [nil, ""] end)
    |> Map.new()
  end

  defp connector_result(_provider, {:ok, data}), do: ok(%{"data" => data})

  defp connector_result(provider, {:error, :not_connected}),
    do: {:error, "Akun #{provider} belum terhubung. Hubungkan di Settings → Apps."}

  defp connector_result(provider, {:error, reason})
       when reason in [:invalid_token, :reconnect_required],
       do: {:error, "Token #{provider} tidak valid. Hubungkan ulang akunnya."}

  defp connector_result(provider, {:error, reason}),
    do: {:error, "#{provider} gagal: #{inspect(reason)}"}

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

  defp require_dm_scope(principal, channel_id, scope) do
    channel_id = to_string(channel_id || "")

    if String.starts_with?(channel_id, ["dm-", "gdm-"]) and
         not ApiKeys.has_scope?(principal, scope) do
      {:error, "API key ini tidak punya akses #{scope} untuk DM."}
    else
      :ok
    end
  end

  defp thread_channel_id(thread_id) do
    case Db.query("SELECT channel_id FROM anticeil_community_threads WHERE id = $1 LIMIT 1", [
           thread_id
         ]) do
      {:ok, [row | _]} -> to_string(row["channel_id"] || "")
      _ -> ""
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

  defp read_tool(name, title, description, properties, required \\ []) do
    %{
      "name" => name,
      "title" => title,
      "description" => description,
      "inputSchema" => schema(properties, required),
      "annotations" => annotations()
    }
  end

  defp write_annotations do
    %{"readOnlyHint" => false, "destructiveHint" => false, "openWorldHint" => false}
  end

  defp field(map, key), do: map[key]

  defp connector_tool(name, title, description, properties, required \\ []) do
    %{
      "name" => name,
      "title" => title,
      "description" =>
        description <> " Requires the provider to be connected in the Anticeil account first.",
      "inputSchema" => schema(properties, required),
      "annotations" => annotations()
    }
  end

  defp string_prop(description), do: %{"type" => "string", "description" => description}

  defp limit_prop do
    %{
      "type" => "integer",
      "minimum" => 1,
      "maximum" => @max_limit,
      "description" => "Max items (default #{@default_limit})."
    }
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
