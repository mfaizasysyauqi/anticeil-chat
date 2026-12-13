defmodule Anticeil.Features.Billing.Presentation.Actions.DewSpend do
  @moduledoc """
  Debit Dew lintas produk (AntApps/Flow) lewat satu ledger: Water Dew dipakai
  lebih dulu, lalu Honey Dew. Hanya untuk service internal dengan
  `x-service-token` yang cocok dengan `AP_INTERNAL_SERVICE_TOKEN`.
  """

  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Config.Env
  alias Anticeil.Features.Billing.Dew

  def spend_dew(conn, body) do
    if authorized?(conn) do
      user_id = body["userId"] |> to_string() |> String.trim()
      amount = body["amount"]

      if user_id == "" or not is_number(amount) or amount <= 0 do
        conn |> put_status(400) |> json(%{ok: false, error: "INVALID_SPEND_REQUEST"})
      else
        before = Dew.load_user_dew_balance(user_id)
        result = Dew.spend_shop_dew(user_id, amount)

        if result.ok do
          water_used = round(min(before.waterDew, amount) * 100) / 100
          honey_used = round(max(0, amount - before.waterDew) * 100) / 100

          json(conn, %{
            ok: true,
            userId: user_id,
            amount: amount,
            waterUsed: water_used,
            honeyUsed: honey_used,
            waterDew: result.balance.waterDew,
            honeyDew: result.balance.honeyDew,
            seasonEndsAt: result.balance.seasonEndsAt
          })
        else
          conn
          |> put_status(402)
          |> json(%{
            ok: false,
            error: "INSUFFICIENT_DEW",
            waterDew: result.balance.waterDew,
            honeyDew: result.balance.honeyDew
          })
        end
      end
    else
      conn |> put_status(401) |> json(%{ok: false, error: "INVALID_SERVICE_TOKEN"})
    end
  end

  defp authorized?(conn) do
    expected = Env.internal_service_token()

    provided =
      conn
      |> get_req_header("x-service-token")
      |> List.first()
      |> to_string()
      |> String.trim()

    expected != "" and provided != "" and byte_size(expected) == byte_size(provided) and
      :crypto.hash_equals(expected, provided)
  end
end
