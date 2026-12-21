defmodule Anticeil.Features.Auth.PasswordPolicyTest do
  use ExUnit.Case, async: true

  alias Anticeil.Features.Auth.Service.PasswordPolicy

  test "classifies weak passwords" do
    assert PasswordPolicy.strength("short") == :weak
    assert PasswordPolicy.strength("12345678") == :weak
    assert PasswordPolicy.strength("aaaaaaaaaa") == :weak
    assert PasswordPolicy.strength("password") == :weak
  end

  test "classifies medium passwords" do
    assert PasswordPolicy.strength("secret123") == :medium
    assert PasswordPolicy.strength("brand-new-pass") == :medium
  end

  test "classifies strong passwords" do
    assert PasswordPolicy.strength("Secret12345!") == :strong
    assert PasswordPolicy.strength("Xk9#mQ2$vLp7") == :strong
  end

  test "validate rejects weak passwords and accepts medium or strong" do
    assert {:error, message} = PasswordPolicy.validate("12345678")
    assert message =~ "terlalu lemah"
    assert :ok = PasswordPolicy.validate("secret123")
    assert :ok = PasswordPolicy.validate("Secret12345!")
  end
end
