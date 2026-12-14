defmodule Anticeil.Features.Users.DataExportTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Users.DataExport

  test "redaksi ekspor membuang key sensitif di semua kedalaman" do
    assert {:ok, redacted} =
             DataExport.redact_export(%{
               "profile" => %{"token" => "abc", "bio" => "halo"},
               "sessions" => [%{"sessionToken" => "abc", "createdAt" => "2026-01-01"}],
               "userId" => "u1"
             })

    assert redacted == %{
             "profile" => %{"bio" => "halo"},
             "sessions" => [%{"createdAt" => "2026-01-01"}],
             "userId" => "u1"
           }
  end
end
