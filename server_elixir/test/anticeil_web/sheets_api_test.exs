defmodule AnticeilWeb.SheetsApiTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Core.Kv
  alias Anticeil.Features.Connectors.Data.SheetsApi

  setup do
    Application.put_env(:anticeil_chat_api, :sheets_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :sheets_http_options)
    end)

    :ok
  end

  test "reads a range" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "GET"
      assert conn.request_path == "/v4/spreadsheets/sheet-1/values/Sheet1!A1:B2"
      assert Plug.Conn.get_req_header(conn, "authorization") == ["Bearer drive-token"]

      Req.Test.json(conn, %{
        "range" => "Sheet1!A1:B2",
        "values" => [["Nama", "Skor"], ["Budi", "90"]]
      })
    end)

    assert {:ok, data} =
             SheetsApi.read_range(user_id, %{
               "spreadsheetId" => "sheet-1",
               "range" => "Sheet1!A1:B2"
             })

    assert data["values"] == [["Nama", "Skor"], ["Budi", "90"]]
  end

  test "writes a range with user entered values" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "PUT"
      assert conn.request_path == "/v4/spreadsheets/sheet-1/values/Sheet1!A1"
      assert conn.query_string =~ "valueInputOption=USER_ENTERED"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      assert Jason.decode!(raw)["values"] == [["Nama", "Skor"], ["Budi", "90"]]

      Req.Test.json(conn, %{
        "updatedRange" => "Sheet1!A1:B2",
        "updatedRows" => 2,
        "updatedCells" => 4
      })
    end)

    assert {:ok, update} =
             SheetsApi.write_range(user_id, %{
               "spreadsheetId" => "sheet-1",
               "range" => "Sheet1!A1",
               "values" => [["Nama", "Skor"], ["Budi", "90"]]
             })

    assert update["updatedRows"] == 2
    assert update["updatedCells"] == 4
  end

  test "appends rows" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v4/spreadsheets/sheet-1/values/Sheet1!A1:append"
      assert conn.query_string =~ "insertDataOption=INSERT_ROWS"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      assert Jason.decode!(raw)["values"] == [["Baris baru"]]

      Req.Test.json(conn, %{
        "updates" => %{"updatedRange" => "Sheet1!A5:C5", "updatedRows" => 1, "updatedCells" => 2}
      })
    end)

    assert {:ok, update} =
             SheetsApi.append_rows(user_id, %{
               "spreadsheetId" => "sheet-1",
               "range" => "Sheet1!A1",
               "values" => [["Baris baru"]]
             })

    assert update["updatedRange"] == "Sheet1!A5:C5"
  end

  test "creates a spreadsheet" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.method == "POST"
      assert conn.request_path == "/v4/spreadsheets"

      {:ok, raw, conn} = Plug.Conn.read_body(conn)
      assert Jason.decode!(raw) == %{"properties" => %{"title" => "Rekap Interview"}}

      Req.Test.json(conn, %{
        "spreadsheetId" => "sheet-new",
        "spreadsheetUrl" => "https://docs.google.com/spreadsheets/d/sheet-new",
        "properties" => %{"title" => "Rekap Interview"}
      })
    end)

    assert {:ok, sheet} =
             SheetsApi.create_spreadsheet(user_id, %{"title" => "Rekap Interview"})

    assert sheet["spreadsheetId"] == "sheet-new"
    assert sheet["title"] == "Rekap Interview"
  end

  test "reads spreadsheet metadata" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    Req.Test.stub(__MODULE__, fn conn ->
      assert conn.request_path == "/v4/spreadsheets/sheet-1"

      Req.Test.json(conn, %{
        "spreadsheetId" => "sheet-1",
        "properties" => %{"title" => "Data"},
        "sheets" => [
          %{
            "properties" => %{
              "title" => "Sheet1",
              "index" => 0,
              "gridProperties" => %{"rowCount" => 100, "columnCount" => 10}
            }
          }
        ]
      })
    end)

    assert {:ok, sheet} = SheetsApi.get_spreadsheet(user_id, "sheet-1")
    assert sheet["title"] == "Data"
    assert [%{"title" => "Sheet1", "rows" => 100}] = sheet["sheets"]
  end

  test "requires a spreadsheetId and values" do
    user_id = "u_#{System.unique_integer([:positive])}"
    seed_drive_connector(user_id)

    assert {:error, message} = SheetsApi.read_range(user_id, %{"range" => "Sheet1!A1"})
    assert message =~ "spreadsheetId"

    assert {:error, message} =
             SheetsApi.write_range(user_id, %{
               "spreadsheetId" => "sheet-1",
               "range" => "Sheet1!A1"
             })

    assert message =~ "values"
  end

  test "returns not_connected without a Google credential" do
    assert {:error, :not_connected} =
             SheetsApi.read_range("u_without_google", %{
               "spreadsheetId" => "sheet-1",
               "range" => "Sheet1!A1"
             })
  end

  defp seed_drive_connector(user_id) do
    Kv.set("drive_connector_#{user_id}", %{
      "accessToken" => "drive-token",
      "refreshToken" => "refresh-token",
      "expiresAt" => System.system_time(:millisecond) + 3_600_000,
      "accountName" => "user@example.com"
    })
  end
end
