defmodule Anticeil.Core.NetTest do
  use ExUnit.Case, async: true

  alias Anticeil.Core.Net

  test "flags private and loopback addresses" do
    for ip <- [
          "127.0.0.1",
          "10.1.2.3",
          "192.168.1.1",
          "172.16.0.1",
          "169.254.169.254",
          "::1",
          "fd00::1",
          "8.8.8.8"
        ] do
      result = Net.is_private_or_local_ip(ip)
      if ip == "8.8.8.8", do: refute(result), else: assert(result)
    end
  end

  test "rejects unsafe urls" do
    assert {:error, _} = Net.assert_safe_external_http_url("http://localhost:3000/x")

    assert {:error, _} =
             Net.assert_safe_external_http_url("http://169.254.169.254/latest/meta-data")

    assert {:error, _} = Net.assert_safe_external_http_url("ftp://example.com/file")
    assert {:error, _} = Net.assert_safe_external_http_url("not a url")
    assert {:ok, _} = Net.assert_safe_external_http_url("https://8.8.8.8/path")
  end

  test "resolves redirect urls against allowed origins" do
    url = Net.resolve_allowed_redirect_url("/dashboard")
    assert String.ends_with?(url, "/dashboard")
  end

  test "appends query params without dropping the existing query" do
    url = Net.append_query_param("https://dev-app.anticeil.com/shop?tab=dew", "topup_order", "COPDEW-1")

    assert URI.parse(url).path == "/shop"
    assert URI.decode_query(URI.parse(url).query) == %{"tab" => "dew", "topup_order" => "COPDEW-1"}
  end

  test "replaces an existing query param instead of duplicating it" do
    url = Net.append_query_param("https://dev-app.anticeil.com/shop?topup_order=OLD", "topup_order", "NEW")

    assert URI.decode_query(URI.parse(url).query) == %{"topup_order" => "NEW"}
  end
end
