defmodule Anticeil.Features.Billing.Presentation.Actions.Credit do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Features.Billing.Presentation.Actions.Support

  def credits(conn, _params) do
    Support.with_authed(conn, fn user_id, conn ->
      credits = Anticeil.Features.Billing.State.load_user_credits(user_id)

      json(conn, %{
        credits: credits,
        availableCount: Enum.count(credits, &(&1.status == "available"))
      })
    end)
  end

  def apply_credit(conn, %{"id" => id}) do
    Support.with_authed(conn, fn user_id, conn ->
      {target, consumed_in_db} = claim_credit_in_db(id, user_id)

      target =
        cond do
          target != nil ->
            target

          consumed_in_db ->
            credits = Anticeil.Features.Billing.State.load_user_credits(user_id)

            if Enum.find(credits, &(&1.id == id)) do
              conn
              |> put_status(400)
              |> json(%{
                success: false,
                message: "Kredit langganan ini sudah digunakan atau kedaluwarsa."
              })
            else
              conn
              |> put_status(404)
              |> json(%{success: false, message: "Kredit langganan tidak ditemukan."})
            end

          true ->
            credits = Anticeil.Features.Billing.State.load_user_credits(user_id)
            found = Enum.find(credits, &(&1.id == id))

            cond do
              is_nil(found) ->
                conn
                |> put_status(404)
                |> json(%{success: false, message: "Kredit langganan tidak ditemukan."})

              found.status != "available" or found.remainingDays <= 0 ->
                conn
                |> put_status(400)
                |> json(%{
                  success: false,
                  message: "Kredit langganan ini sudah digunakan atau kedaluwarsa."
                })

              true ->
                found
            end
        end

      case target do
        %Plug.Conn{} ->
          target

        target ->
          activate_credit(conn, user_id, target)
      end
    end)
  end

  defp claim_credit_in_db(id, user_id) do
    case Anticeil.Core.Db.query(
           """
           UPDATE anticeil_subscription_credits
           SET status = 'consumed', remaining_days = 0, redeemed_at = NOW(), updated_at = NOW()
           WHERE id = $1 AND user_id = $2 AND status = 'available' AND remaining_days > 0
           RETURNING *
           """,
           [id, user_id]
         ) do
      {:ok, [row | _]} ->
        target = %{
          id: row["id"],
          planId: row["plan_id"],
          planName: row["plan_name"],
          durationDays: max(30, Support.to_int(row["duration_days"], 30)),
          remainingDays: max(30, Support.to_int(row["duration_days"], 30)),
          source: row["source"] || "gift",
          sourceCode: row["source_code"] || nil,
          status: "consumed",
          redeemedAt:
            Anticeil.Core.Time.to_js_iso(row["redeemed_at"]) || Anticeil.Core.Time.now_iso(),
          createdAt:
            Anticeil.Core.Time.to_js_iso(row["created_at"]) || Anticeil.Core.Time.now_iso()
        }

        {target, true}

      _ ->
        {nil, true}
    end
  rescue
    _ -> {nil, false}
  end

  defp activate_credit(conn, user_id, target) do
    current = Anticeil.Features.Billing.State.load_user_subscription(user_id)
    plan_meta = Anticeil.Features.Billing.Plans.get_subscription_plan_meta(target.planId)
    resolved_plan_id = if plan_meta.planId == "free", do: "nectar_boost", else: plan_meta.planId
    resolved_meta = Anticeil.Features.Billing.Plans.subscription_plans()[resolved_plan_id]
    add_ms = target.remainingDays * 24 * 60 * 60 * 1000
    now_ms = System.system_time(:millisecond)
    new_renew_ms = now_ms + add_ms
    current_renew_ms = current[:renewsAt] |> Anticeil.Core.Time.parse_ms()

    new_renew_ms =
      if current.status == "active" and current.planId != "free" and current_renew_ms > now_ms do
        if current.planId == resolved_plan_id do
          current_renew_ms + add_ms
        else
          leftover_days = div(current_renew_ms - now_ms, 24 * 60 * 60 * 1000)

          if leftover_days >= 1 do
            Anticeil.Features.Billing.State.save_user_credit(user_id, %{
              id: "cred_sw_#{System.system_time(:millisecond)}",
              planId: current.planId,
              planName: current.planName,
              durationDays: leftover_days,
              remainingDays: leftover_days,
              source: "plan_switch",
              sourceCode: nil,
              status: "available",
              createdAt: Anticeil.Core.Time.now_iso()
            })
          end

          new_renew_ms
        end
      else
        new_renew_ms
      end

    consumed_credit = %{
      target
      | remainingDays: 0,
        status: "consumed",
        redeemedAt: Anticeil.Core.Time.now_iso()
    }

    Anticeil.Features.Billing.State.save_user_credit(user_id, consumed_credit)

    Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
      planId: resolved_plan_id,
      planName: resolved_meta.planName,
      status: "active",
      boostSlots: max(current.boostSlots || 0, resolved_meta.boostSlots),
      billingCycle: if(target.durationDays >= 360, do: "year", else: "month"),
      cancelAtPeriodEnd: false,
      canceledAt: nil,
      renewsAt: Anticeil.Core.Time.to_js_iso(DateTime.from_unix!(new_renew_ms, :millisecond))
    })

    dew_credit =
      Anticeil.Features.Billing.Dew.credit_subscription_dew_bonus(
        user_id,
        resolved_plan_id,
        "credit_#{target.id}"
      )

    updated_sub = Anticeil.Features.Billing.State.load_user_subscription(user_id)

    json(conn, %{
      success: true,
      subscription: updated_sub,
      credit: consumed_credit,
      credits: updated_sub.credits,
      dewGranted: dew_credit.dewGranted,
      newBalance: dew_credit[:newBalance],
      message:
        "Kredit #{resolved_meta.planName} (#{target.durationDays} hari) berhasil diaktifkan!"
    })
  end
end
