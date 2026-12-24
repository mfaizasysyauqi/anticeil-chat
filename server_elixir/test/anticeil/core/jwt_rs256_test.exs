defmodule Anticeil.Core.JwtRs256Test do
  use ExUnit.Case, async: false

  alias Anticeil.Core.Jwt

  setup do
    key = :public_key.generate_key({:rsa, 2048, 65537})
    modulus = elem(key, 2)
    public_exponent = elem(key, 3)

    private_pem =
      :public_key.pem_encode([
        :public_key.pem_entry_encode(:PrivateKeyInfo, key)
      ])

    public_pem =
      :public_key.pem_encode([
        :public_key.pem_entry_encode(
          :SubjectPublicKeyInfo,
          {:RSAPublicKey, modulus, public_exponent}
        )
      ])

    System.put_env("AP_JWT_PRIVATE_KEY", private_pem)
    System.put_env("AP_JWT_PUBLIC_KEY", public_pem)

    on_exit(fn ->
      System.delete_env("AP_JWT_PRIVATE_KEY")
      System.delete_env("AP_JWT_PUBLIC_KEY")
    end)

    :ok
  end

  test "menandatangani dengan RS256 saat private key tersedia" do
    token = Jwt.sign(%{"id" => "user_1"})
    [header_b64 | _] = String.split(token, ".")
    header = header_b64 |> Base.url_decode64!(padding: false) |> Jason.decode!()

    assert header["alg"] == "RS256"

    claims = Jwt.verify(token)
    assert claims["id"] == "user_1"
    assert claims["iss"] == "activepieces"
  end

  test "menolak token RS256 yang diubah" do
    token = Jwt.sign(%{"id" => "user_1"})
    [header, _payload, _signature] = String.split(token, ".")
    tampered_payload = Base.url_encode64(Jason.encode!(%{"id" => "hacker", "exp" => 9_999_999_999}), padding: false)

    assert Jwt.verify("#{header}.#{tampered_payload}.#{Enum.at(String.split(token, "."), 2)}") == nil
  end

  test "memverifikasi token RS256 dengan menurunkan public key dari private key" do
    token = Jwt.sign(%{"id" => "user_1"})
    System.delete_env("AP_JWT_PUBLIC_KEY")

    claims = Jwt.verify(token)
    assert claims["id"] == "user_1"
  end

  test "menolak token RS256 bila public key tidak dikonfigurasi" do
    token = Jwt.sign(%{"id" => "user_1"})
    System.delete_env("AP_JWT_PUBLIC_KEY")
    System.delete_env("AP_JWT_PRIVATE_KEY")

    assert Jwt.verify(token) == nil
  end
end
