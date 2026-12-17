defmodule Anticeil.Features.Connectors.Data.Clients.McpClientTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Connectors.Data.Clients.McpClient

  test "rejects loopback and private addresses by default" do
    urls = [
      "http://127.0.0.1:3000",
      "http://localhost:3000",
      "http://[::1]:3000",
      "https://10.0.0.5",
      "https://169.254.169.254",
      "https://192.168.1.10",
      "http://172.16.0.1"
    ]

    for url <- urls do
      assert {:error, _} = McpClient.validate_url(url), "expected #{url} to be rejected"
    end
  end

  test "rejects non-http schemes" do
    assert {:error, _} = McpClient.validate_url("ftp://example.com")
  end

  test "rejects unresolvable hosts" do
    assert {:error, _} = McpClient.validate_url("https://nonexistent-host.invalid")
  end

  test "accepts a public https host" do
    assert {:ok, _} = McpClient.validate_url("https://example.com")
  end
end
