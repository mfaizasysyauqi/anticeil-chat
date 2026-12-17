defmodule Anticeil.Core.SecretStoreTest do
  use ExUnit.Case, async: true

  alias Anticeil.Core.SecretStore

  @key "test-encryption-key"

  test "sensitive values round-trip through the encrypted envelope" do
    value = %{"accessToken" => "tok_123", "refreshToken" => "ref_456"}
    encoded = SecretStore.encode_for_storage("youtube_connector_user_1", value, @key)

    assert %{"__enc" => _} = encoded
    refute encoded == value
    assert SecretStore.decode_from_storage(encoded, @key) == value
  end

  test "non-sensitive values are stored as-is" do
    value = %{"name" => "general"}
    assert SecretStore.encode_for_storage("colony_channels_kv", value, @key) == value
  end

  test "legacy plaintext values still decode" do
    assert SecretStore.decode_from_storage(%{"accessToken" => "old"}, @key) == %{
             "accessToken" => "old"
           }
  end

  test "values cannot be decrypted with a different key" do
    encoded = SecretStore.encode_for_storage("github_connector_u1", %{"accessToken" => "x"}, @key)
    assert %{"__enc" => _} = SecretStore.decode_from_storage(encoded, "other-key")
  end

  test "values stay plaintext when no key material is configured" do
    value = %{"accessToken" => "tok"}
    assert SecretStore.encode_for_storage("notion_connector_u1", value, nil) == value
  end
end
