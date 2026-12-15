defmodule Anticeil.Features.Billing.Presentation.Actions.DewClaim do
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Features.Billing.Dew
  alias Anticeil.Features.Billing.Presentation.Actions.Support

  def claim_daily_dew(conn, _params) do
    Support.with_authed(conn, fn user_id, conn ->
      result = Dew.claim_daily_dew(user_id)

      json(conn, %{
        ok: true,
        claimed: result.claimed,
        amount: result.amount,
        waterDew: result.balance.waterDew,
        honeyDew: result.balance.honeyDew,
        seasonEndsAt: result.balance.seasonEndsAt,
        nextDailyClaimAt: Dew.next_daily_claim_at_iso(),
        balance: result.balance
      })
    end)
  end
end
