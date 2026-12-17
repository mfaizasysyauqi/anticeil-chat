defmodule AnticeilWeb.TwoFactorSessionsTest do
  use Anticeil.DbCase, async: false

  @moduletag :db

  alias Anticeil.Features.Community.Engine.Sessions
  alias Anticeil.Features.Users.TwoFactor

  test "totp codes are generated and verified" do
    secret = TwoFactor.generate_base32_secret()
    assert String.length(secret) == 16

    key = TwoFactor.decode_base32_secret(secret)
    assert byte_size(key) == 10

    step = div(System.system_time(:millisecond), 30_000)
    digest = :crypto.mac(:hmac, :sha, key, <<step::big-64>>)
    offset = :binary.last(digest) |> Bitwise.band(0x0F)

    bin =
      Bitwise.band(:binary.at(digest, offset), 0x7F) * 16_777_216 +
        :binary.at(digest, offset + 1) * 65_536 +
        :binary.at(digest, offset + 2) * 256 +
        :binary.at(digest, offset + 3)

    code = bin |> rem(1_000_000) |> Integer.to_string() |> String.pad_leading(6, "0")

    assert TwoFactor.verify_totp_code(secret, code) == true
    assert TwoFactor.verify_totp_code(secret, "000000") == false
    assert TwoFactor.verify_totp_code(secret, "12345") == false
    assert TwoFactor.verify_totp_code("", code) == false
  end

  test "backup codes have the expected format" do
    codes = TwoFactor.generate_secure_backup_codes()
    assert length(codes) == 8
    assert Enum.all?(codes, &Regex.match?(~r/^[A-Z2-9]{4}-[A-Z2-9]{4}$/, &1))
    assert length(Enum.uniq(codes)) == 8
  end

  test "device sessions track the current client" do
    user = sign_up("sessions-user@example.com")

    desktop_headers = %{
      "user-agent" => "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/122.0.0.0 Safari/537.36",
      "x-forwarded-for" => "203.0.113.10"
    }

    assert {:ok, [current]} = Sessions.get_user_sessions(user["id"], desktop_headers)
    assert current["deviceName"] == "Chrome on Windows"
    assert current["platform"] == "windows"
    assert current["deviceType"] == "desktop"
    assert current["isCurrent"] == true
    assert current["ipAddress"] == "203.0.113.10"

    mobile_headers = %{
      "user-agent" => "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/605.1.15",
      "x-forwarded-for" => "203.0.113.11"
    }

    assert {:ok, [updated_current]} = Sessions.get_user_sessions(user["id"], mobile_headers)
    assert updated_current["id"] == current["id"]
    assert updated_current["deviceType"] == "mobile"
    assert updated_current["isCurrent"] == true

    Anticeil.Core.Kv.set("user_sessions_#{user["id"]}", [
      updated_current,
      %{"id" => "sess_old", "isCurrent" => false, "deviceName" => "Lama"}
    ])

    assert {:ok, sessions} = Sessions.get_user_sessions(user["id"], desktop_headers)
    assert length(sessions) == 2
    assert length(Enum.filter(sessions, & &1["isCurrent"])) == 1
    assert hd(sessions)["id"] == current["id"]
    assert Enum.at(sessions, 1)["id"] == "sess_old"
    assert Enum.at(sessions, 1)["isCurrent"] == false

    assert {:error, 401, _} = Sessions.get_user_sessions(nil, %{})
  end

  test "two-factor setup, enable, backup codes and disable lifecycle" do
    user = sign_up("twofa-user@example.com")

    assert TwoFactor.get_status(user["id"]).isEnabled == false

    assert {:error, 400, _} = TwoFactor.enable(user["id"], "123456")

    assert {:ok, %{secret: secret, otpauthUrl: otpauth}} =
             TwoFactor.setup(user["id"], user["email"])

    assert otpauth =~ "otpauth://totp/Anticeil:"
    assert otpauth =~ "secret=#{secret}"

    key = TwoFactor.decode_base32_secret(secret)
    step = div(System.system_time(:millisecond), 30_000)
    digest = :crypto.mac(:hmac, :sha, key, <<step::big-64>>)
    offset = :binary.last(digest) |> Bitwise.band(0x0F)

    bin =
      Bitwise.band(:binary.at(digest, offset), 0x7F) * 16_777_216 +
        :binary.at(digest, offset + 1) * 65_536 +
        :binary.at(digest, offset + 2) * 256 +
        :binary.at(digest, offset + 3)

    code = bin |> rem(1_000_000) |> Integer.to_string() |> String.pad_leading(6, "0")

    assert {:error, 400, %{error: "INVALID_TOTP_CODE"}} = TwoFactor.enable(user["id"], "000000")
    assert {:ok, enabled} = TwoFactor.enable(user["id"], code)
    assert enabled.isEnabled == true
    assert length(enabled.backupCodes) == 8

    status = TwoFactor.get_status(user["id"])
    assert status.isEnabled == true
    assert status.hasBackupCodes == true
    assert status.backupCodesRemaining == 8

    assert {:ok, %{backupCodes: codes}} = TwoFactor.get_backup_codes(user["id"])
    assert length(codes) == 8

    assert {:ok, %{backupCodes: regenerated}} =
             TwoFactor.regenerate_backup_codes(user["id"], %{"password" => "secret123"})
    assert length(regenerated) == 8
    assert regenerated != codes

    assert {:ok, %{isEnabled: false}} =
             TwoFactor.disable(user["id"], %{"password" => "secret123"})
    assert TwoFactor.get_status(user["id"]).isEnabled == false
    assert {:error, 400, _} = TwoFactor.get_backup_codes(user["id"])
  end

  test "sessions can be deleted individually or revoked except the current one" do
    user = sign_up("sessions-revoke@example.com")
    key = "user_sessions_#{user["id"]}"

    Anticeil.Core.Kv.set(key, [
      %{"id" => "sess_current", "isCurrent" => true},
      %{"id" => "sess_other", "isCurrent" => false}
    ])

    assert {:ok, %{success: true}} = Sessions.delete_session(user["id"], "sess_other")
    assert Enum.map(Anticeil.Core.Kv.get(key), & &1["id"]) == ["sess_current"]

    Anticeil.Core.Kv.set(key, [
      %{"id" => "sess_current", "isCurrent" => true},
      %{"id" => "sess_other2", "isCurrent" => false}
    ])

    assert {:ok, %{success: true}} = Sessions.revoke_other_sessions(user["id"])
    assert Enum.map(Anticeil.Core.Kv.get(key), & &1["id"]) == ["sess_current"]
  end
end
