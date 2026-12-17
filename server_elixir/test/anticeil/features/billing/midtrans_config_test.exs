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

  test "notifikasi Midtrans diterima dengan signature dari server key aktif" do
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-sandbox")

    body = %{"order_id" => "ORDER-1", "status_code" => "200", "gross_amount" => "19000.00"}

    signature =
      :crypto.hash(:sha512, "ORDER-120019000.00SB-Mid-server-sandbox")
      |> Base.encode16(case: :lower)

    assert Midtrans.verify_notification_signature(Map.put(body, "signature_key", signature))
  end

  test "notifikasi dengan signature dari key cadangan di env lain tetap diterima" do
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-sandbox")
    System.put_env("AP_MIDTRANS_CLIENT_KEY", "Mid-server-legacy")

    body = %{"order_id" => "ORDER-2", "status_code" => "200", "gross_amount" => "1000.00"}

    signature =
      :crypto.hash(:sha512, "ORDER-22001000.00Mid-server-legacy")
      |> Base.encode16(case: :lower)

    assert Midtrans.verify_notification_signature(Map.put(body, "signature_key", signature))
  end

  test "notifikasi dengan signature yang tidak dikenal ditolak" do
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-sandbox")

    refute Midtrans.verify_notification_signature(%{
             "order_id" => "ORDER-3",
             "status_code" => "200",
             "gross_amount" => "1000.00",
             "signature_key" => String.duplicate("a", 128)
           })
  end
end
