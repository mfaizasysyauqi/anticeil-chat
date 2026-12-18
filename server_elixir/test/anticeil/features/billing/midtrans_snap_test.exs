defmodule Anticeil.Features.Billing.MidtransSnapTest do
  use ExUnit.Case, async: false

  alias Anticeil.Features.Billing.{Gateway, Midtrans}

  setup do
    previous = System.get_env("AP_MIDTRANS_SERVER_KEY")
    System.put_env("AP_MIDTRANS_SERVER_KEY", "SB-Mid-server-test123")
    Application.put_env(:anticeil_chat_api, :midtrans_http_options, plug: {Req.Test, __MODULE__})

    on_exit(fn ->
      Application.delete_env(:anticeil_chat_api, :midtrans_http_options)

      if previous,
        do: System.put_env("AP_MIDTRANS_SERVER_KEY", previous),
        else: System.delete_env("AP_MIDTRANS_SERVER_KEY")
    end)

    :ok
  end

  test "maps saved payment providers to Snap payment codes" do
    assert Gateway.midtrans_payment_codes("e-wallet", "QRIS") == ["other_qris"]
    assert Gateway.midtrans_payment_codes("e-wallet", "GoPay") == ["gopay"]
    assert Gateway.midtrans_payment_codes("e-wallet", "OVO") == ["ovo"]
    assert Gateway.midtrans_payment_codes("e-wallet", "DANA") == ["dana"]
    assert Gateway.midtrans_payment_codes("e-wallet", "ShopeePay") == ["shopeepay"]
    assert Gateway.midtrans_payment_codes("e-wallet", "LinkAja") == []
    assert Gateway.midtrans_payment_codes("bank_transfer", "BCA Virtual Account") == ["bca_va"]
    assert Gateway.midtrans_payment_codes("bank_transfer", "Mandiri Virtual Account") == [
             "echannel"
           ]

    assert Gateway.midtrans_payment_codes("bank_transfer", "Permata Virtual Account") == [
             "permata_va"
           ]

    assert Gateway.midtrans_payment_codes("card", "Visa") == ["credit_card"]
    assert Gateway.snap_payment_options(nil) == %{enabledPayments: []}
  end

  test "snap payload carries the payment preference, user id and card saving" do
    parent = self()

    Req.Test.stub(__MODULE__, fn conn ->
      {:ok, body, conn} = Plug.Conn.read_body(conn)
      send(parent, {:snap_payload, Jason.decode!(body)})

      Req.Test.json(conn, %{
        "token" => "snap-token-1",
        "redirect_url" => "https://app.sandbox.midtrans.com/snap/v4/redirection/snap-token-1"
      })
    end)

    assert {:ok, %{snapToken: "snap-token-1", isProduction: false}} =
             Midtrans.create_snap_transaction(%{
               orderId: "AC-SUB-NEC-1",
               grossAmount: 85_000,
               itemName: "Nectar",
               planId: "nectar_boost",
               userName: "Tester",
               userEmail: "tester@example.com",
               userId: "usr_123",
               enabledPayments: ["gopay"]
             })

    assert_received {:snap_payload, payload}
    assert payload["enabled_payments"] == ["gopay"]
    assert payload["user_id"] == "usr_123"
    assert payload["credit_card"] == %{"secure" => true, "save_card" => true}
    assert payload["transaction_details"]["order_id"] == "AC-SUB-NEC-1"
    assert payload["transaction_details"]["gross_amount"] == 85_000
  end

  test "snap retries without enabled payments when Midtrans rejects them" do
    Req.Test.stub(__MODULE__, fn conn ->
      {:ok, body, conn} = Plug.Conn.read_body(conn)
      payload = Jason.decode!(body)

      if payload["enabled_payments"] do
        conn
        |> Plug.Conn.put_status(400)
        |> Req.Test.json(%{"error_messages" => ["enabled_payments is invalid"]})
      else
        Req.Test.json(conn, %{"token" => "snap-token-2"})
      end
    end)

    assert {:ok, %{snapToken: "snap-token-2"}} =
             Midtrans.create_snap_transaction(%{
               orderId: "AC-SUB-NEC-2",
               grossAmount: 85_000,
               itemName: "Nectar",
               planId: "nectar_boost",
               userName: "Tester",
               userEmail: "tester@example.com",
               enabledPayments: ["not_a_real_code"]
             })
  end

  test "snap reports midtrans errors instead of crashing" do
    Req.Test.stub(__MODULE__, fn conn ->
      conn
      |> Plug.Conn.put_status(401)
      |> Req.Test.json(%{"status_message" => "Access denied due to unauthorized transaction"})
    end)

    assert {:error, message} =
             Midtrans.create_snap_transaction(%{
               orderId: "AC-SUB-NEC-3",
               grossAmount: 85_000,
               itemName: "Nectar",
               planId: "nectar_boost",
               userName: "Tester",
               userEmail: "tester@example.com"
             })

    assert message =~ "401"
  end
end
