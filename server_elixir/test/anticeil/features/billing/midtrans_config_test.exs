defmodule Anticeil.Features.Billing.MidtransConfigTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Billing.Gateway
  alias Anticeil.Features.Billing.Midtrans

  @env_names [
    "AP_MIDTRANS_IS_PRODUCTION",
    "AP_MIDTRANS_SERVER_KEY",
    "MIDTRANS_SERVER_KEY",
    "AP_MIDTRANS_PRODUCTION_SERVER_KEY",
    "AP_MIDTRANS_SANDBOX_SERVER_KEY",
    "AP_MIDTRANS_CLIENT_KEY",
    "AP_MIDTRANS_PRODUCTION_CLIENT_KEY",
    "AP_MIDTRANS_SANDBOX_CLIENT_KEY",
    "VITE_MIDTRANS_CLIENT_KEY"
  ]

  setup do
    previous = Map.new(@env_names, fn name -> {name, System.get_env(name)} end)
    Enum.each(@env_names, &System.delete_env/1)

    on_exit(fn ->
      Enum.each(previous, fn
        {name, nil} -> System.delete_env(name)
        {name, value} -> System.put_env(name, value)
      end)
    end)

    :ok
  end

  test "flag production dikoreksi saat server key terpasang adalah sandbox" do
    System.put_env("AP_MIDTRANS_IS_PRODUCTION", "true")
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-sandbox")

    config = Gateway.get_midtrans_config()

    assert config.isProduction == false
    assert config.serverKey == "SB-Mid-server-sandbox"
  end

  test "flag sandbox dikoreksi saat server key terpasang adalah production" do
    System.put_env("AP_MIDTRANS_SERVER_KEY", "Mid-server-production")

    config = Gateway.get_midtrans_config()

    assert config.isProduction == true
    assert config.serverKey == "Mid-server-production"
  end

  test "server key production spesifik menang atas key generik yang basi" do
    System.put_env("AP_MIDTRANS_IS_PRODUCTION", "true")
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-basi")
    System.put_env("AP_MIDTRANS_PRODUCTION_SERVER_KEY", "Mid-server-production")

    config = Gateway.get_midtrans_config()

    assert config.isProduction == true
    assert config.serverKey == "Mid-server-production"
  end

  test "server key tidak pernah dikembalikan sebagai client key" do
    System.put_env("AP_MIDTRANS_SANDBOX_SERVER_KEY", "SB-Mid-server-sandbox")
    System.put_env("AP_MIDTRANS_SANDBOX_CLIENT_KEY", "SB-Mid-server-salah")

    config = Gateway.get_midtrans_config()

    assert config.clientKey == ""
  end

  test "client key sah dipakai apa adanya" do
    System.put_env("AP_MIDTRANS_SANDBOX_SERVER_KEY", "SB-Mid-server-sandbox")
    System.put_env("AP_MIDTRANS_SANDBOX_CLIENT_KEY", "Mid-client-valid")

    config = Gateway.get_midtrans_config()

    assert config.clientKey == "Mid-client-valid"
  end

  test "nominal tidak valid ditolak sebelum memanggil Midtrans" do
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-sandbox")

    assert {:error, "Nominal pembayaran tidak valid."} =
             Midtrans.create_snap_transaction(%{
               orderId: "TEST-1",
               grossAmount: 0,
               itemName: "Item",
               planId: "plan",
               userName: "User",
               userEmail: "user@example.com"
             })
  end

  test "tanpa server key transaksi ditolak" do
    assert {:error, "Midtrans belum dikonfigurasi di server."} =
             Midtrans.create_snap_transaction(%{
               orderId: "TEST-2",
               grossAmount: 19_000,
               itemName: "Item",
               planId: "plan",
               userName: "User",
               userEmail: "user@example.com"
             })
  end
end
