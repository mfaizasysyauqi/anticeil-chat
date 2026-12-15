defmodule Anticeil.Features.Billing.Presentation.Actions.DewSpend do
  @moduledoc """
  Debit Dew lintas produk (AntApps/Flow) lewat satu ledger: Water Dew dipakai
  lebih dulu, lalu Honey Dew. Idempoten per `idempotencyKey` dan dibatasi kuota
  harian platform (total 3100 request, porsi free untuk Water Dew). Hanya untuk
  service internal dengan `x-service-token` yang cocok dengan
  `AP_INTERNAL_SERVICE_TOKEN`.
  """

  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Config.Env
  alias Anticeil.Features.Billing.Dew

  def spend_dew(conn, body) do
    if authorized?(conn) do
      user_id = body["userId"] |> to_string() |> String.trim()
      idempotency_key = body["idempotencyKey"] |> to_string() |> String.trim()
      amount = body["amount"]

      if user_id == "" or idempotency_key == "" or not is_number(amount) or amount <= 0 do
        conn |> put_status(400) |> json(%{ok: false, error: "INVALID_SPEND_REQUEST"})
      else
        user_id
        |> Dew.spend_request_dew(idempotency_key, amount)
        |> respond(conn, user_id)
      end
    else
      conn |> put_status(401) |> json(%{ok: false, error: "INVALID_SERVICE_TOKEN"})
    end
  end

  def dew_balance(conn, params) do
    if authorized?(conn) do
      user_id = params["userId"] |> to_string() |> String.trim()

      if user_id == "" do
        conn |> put_status(400) |> json(%{ok: false, error: "USER_ID_REQUIRED"})
      else
        balance = Dew.load_user_dew_balance(user_id)

        json(conn, %{
          ok: true,
          userId: user_id,
          dew: balance.dew,
          waterDew: balance.waterDew,
          honeyDew: balance.honeyDew,
          seasonKey: balance.seasonKey,
          seasonEndsAt: balance.seasonEndsAt
        })
      end
    else
      conn |> put_status(401) |> json(%{ok: false, error: "INVALID_SERVICE_TOKEN"})
    end
  end

  defp respond({:ok, response}, conn, user_id) do
    json(conn, Map.merge(%{ok: true, userId: user_id, replayed: false}, response))
  end

  defp respond({:replay, response}, conn, user_id) do
    json(conn, Map.merge(%{ok: true, userId: user_id, replayed: true}, response))
  end

  defp respond({:error, :insufficient_dew, balance}, conn, _user_id) do
    conn
    |> put_status(402)
    |> json(%{
      ok: false,
      error: "INSUFFICIENT_DEW",
      waterDew: balance.waterDew,
      honeyDew: balance.honeyDew
    })
  end

  defp respond({:error, :free_quota_exhausted, _balance}, conn, _user_id) do
    conn
    |> put_status(429)
    |> json(%{
      ok: false,
      error: "FREE_QUOTA_EXHAUSTED",
      requestsPerDay: Env.dew_requests_per_day(),
      freeQuota: Dew.free_request_quota()
    })
  end

  defp respond({:error, :daily_quota_exhausted, _balance}, conn, _user_id) do
    conn
    |> put_status(429)
    |> json(%{
      ok: false,
      error: "DAILY_QUOTA_EXHAUSTED",
      requestsPerDay: Env.dew_requests_per_day()
    })
  end

  defp respond({:error, reason, _balance}, conn, _user_id) do
    conn |> put_status(400) |> json(%{ok: false, error: to_string(reason)})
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
