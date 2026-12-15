defmodule AnticeilWeb.GmailApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.GmailApi

  setup do
    Application.put_env(:anticeil_chat_api, :gmail_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :gmail_http_options)
    end)

    :ok
  end

  test "lists messages with the Gmail query" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_gmail_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/gmail/v1/users/me/messages"
      assert conn.query_string =~ "q=from%3Abos"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer gmail-token"]

      Req.Test.json(conn, %{
        "messages" => [
          %{"id" => "msg-1", "threadId" => "th-1"},
          %{"id" => "msg-2", "threadId" => "th-2"}
        ]
      })
    end)

    assert {:ok, messages} = GmailApi.list_messages(user_id, %{"query" => "from:bos"})

    assert messages == [
             %{"id" => "msg-1", "threadId" => "th-1"},
             %{"id" => "msg-2", "threadId" => "th-2"}
           ]
  end

  test "reads one message with headers and plain text body" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_gmail_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/gmail/v1/users/me/messages/msg-1"

      Req.Test.json(conn, %{
        "id" => "msg-1",
        "threadId" => "th-1",
        "snippet" => "Halo dunia",
        "payload" => %{
          "mimeType" => "multipart/alternative",
          "headers" => [
            %{"name" => "Subject", "value" => "Rapat Besok"},
            %{"name" => "From", "value" => "bos@example.com"}
          ],
          "parts" => [
            %{
              "mimeType" => "text/plain",
              "body" => %{"data" => Base.url_encode64("Halo dunia", padding: false)}
            }
          ]
        }
      })
    end)

    assert {:ok, message} = GmailApi.get_message(user_id, "msg-1")
    assert message["subject"] == "Rapat Besok"
    assert message["from"] == "bos@example.com"
    assert message["body"] == "Halo dunia"
  end

  test "lists labels" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_gmail_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/gmail/v1/users/me/labels"

      Req.Test.json(conn, %{
        "labels" => [
          %{"id" => "INBOX", "name" => "INBOX", "type" => "system"},
          %{"id" => "Label_1", "name" => "Kerja", "type" => "user"}
        ]
      })
    end)

    assert {:ok, labels} = GmailApi.list_labels(user_id)
    assert Enum.any?(labels, &(&1["name"] == "INBOX"))
  end

  test "returns not_connected without a Gmail credential" do
    assert {:error, :not_connected} = GmailApi.list_messages("u_without_gmail", %{})
  end

  defp seed_gmail_connector(user_id) do
    Kv.set("gmail_connector_#{user_id}", %{
      "accessToken" => "gmail-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "user@example.com"
    })
  end
end
