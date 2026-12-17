defmodule Anticeil.Features.Billing.Presentation.Actions.Subscription do
  import Plug.Conn
  import Phoenix.Controller, only: [json: 2]

  alias Anticeil.Features.Billing.Presentation.Actions.Support

  def get_subscription(conn, _params) do
    Support.with_authed(conn, fn user_id, conn ->
      json(conn, Anticeil.Features.Billing.State.load_user_subscription(user_id))
    end)
  end

  def debug_set_plan(conn, body) do
    if not Anticeil.Config.Env.debug_tools?() do
      conn |> put_status(404) |> json(%{success: false, message: "Not found"})
    else
      Support.with_authed(conn, fn user_id, conn ->
        plan_id = to_string(body["planId"] || "free")
        plans = Anticeil.Features.Billing.Plans.subscription_plans()

        case Map.get(plans, plan_id) do
          nil ->
            conn
            |> put_status(400)
            |> json(%{success: false, message: "Plan tidak dikenal."})

          plan ->
            renews_at =
              if plan_id == "free" do
                nil
              else
                Anticeil.Features.Community.Boost.Schedule.add_calendar_months_utc(
                  DateTime.utc_now(),
                  1
                )
                |> Anticeil.Core.Time.to_js_iso()
              end

            Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
              planId: plan.planId,
              planName: plan.planName,
              status: if(plan_id == "free", do: "none", else: "active"),
              boostSlots: plan.boostSlots,
              billingCycle: "month",
              cancelAtPeriodEnd: false,
              canceledAt: nil,
              renewsAt: renews_at
            })

            json(conn, Anticeil.Features.Billing.State.load_user_subscription(user_id))
        end
      end)
    end
  end

  def create_subscription(conn, body) do
    Support.with_authed(conn, fn user_id, conn ->
      requested_plan = to_string(body["planId"] || "free")

      if requested_plan != "free" do
        conn
        |> put_status(400)
        |> json(%{
          success: false,
          error: "PAYMENT_VERIFICATION_REQUIRED",
          message:
            "Aktivasi langganan berbayar memerlukan verifikasi pembayaran Midtrans atau klaim kredit."
        })
      else
        Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
          planId: "free",
          planName: Anticeil.Features.Billing.Plans.subscription_plans()["free"].planName,
          status: "none",
          boostSlots: 0,
          billingCycle: "month",
          cancelAtPeriodEnd: false,
          canceledAt: Anticeil.Core.Time.now_iso(),
          renewsAt: nil
        })

        json(conn, Anticeil.Features.Billing.State.load_user_subscription(user_id))
      end
    end)
  end

  def cancel_subscription(conn, body) do
    Support.with_authed(conn, fn user_id, conn ->
      current = Anticeil.Features.Billing.State.load_user_subscription(user_id)
      immediate = body["immediate"] == true
      now_iso = Anticeil.Core.Time.now_iso()
      renew_ms = current[:renewsAt] |> Anticeil.Core.Time.parse_ms()
      has_future_period = renew_ms > System.system_time(:millisecond)

      if not immediate and current.planId != "free" and has_future_period do
        Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
          planId: current.planId,
          planName: current.planName,
          status: "canceled",
          boostSlots: current.boostSlots,
          billingCycle: current.billingCycle,
          cancelAtPeriodEnd: true,
          canceledAt: now_iso,
          renewsAt: current[:renewsAt]
        })
      else
        Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
          planId: "free",
          planName: Anticeil.Features.Billing.Plans.subscription_plans()["free"].planName,
          status: "none",
          boostSlots: 0,
          billingCycle: "month",
          cancelAtPeriodEnd: false,
          canceledAt: now_iso,
          renewsAt: nil
        })
      end

      json(conn, Anticeil.Features.Billing.State.load_user_subscription(user_id))
    end)
  end

  def resume_subscription(conn, _body) do
    Support.with_authed(conn, fn user_id, conn ->
      current = Anticeil.Features.Billing.State.load_user_subscription(user_id)
      renew_ms = current[:renewsAt] |> Anticeil.Core.Time.parse_ms()

      if current.planId == "free" or renew_ms <= System.system_time(:millisecond) do
        conn
        |> put_status(400)
        |> json(%{
          success: false,
          message: "Tidak ada langganan dibatalkan yang masih aktif periodenya untuk dilanjutkan."
        })
      else
        Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
          planId: current.planId,
          planName: current.planName,
          status: "active",
          boostSlots: current.boostSlots,
          billingCycle: current.billingCycle,
          cancelAtPeriodEnd: false,
          canceledAt: nil,
          renewsAt: current[:renewsAt]
        })

        json(conn, Anticeil.Features.Billing.State.load_user_subscription(user_id))
      end
    end)
  end

  def reward_choice(conn, body) do
    Support.with_authed(conn, fn user_id, conn ->
      choice_id = body["choiceId"] |> to_string() |> String.trim()

      choice =
        Enum.find(Anticeil.Features.Billing.State.nectar_reward_choices(), &(&1.id == choice_id))

      if is_nil(choice) do
        conn |> put_status(400) |> json(%{success: false, message: "Pilihan hadiah tidak valid."})
      else
        apply_reward_choice(conn, user_id, choice)
      end
    end)
  end

  defp apply_reward_choice(conn, user_id, choice) do
    current = Anticeil.Features.Billing.State.load_user_subscription(user_id)
    renew_ms = current[:renewsAt] |> Anticeil.Core.Time.parse_ms()

    is_active_paid =
      current.status == "active" or
        (current.status == "canceled" and renew_ms > System.system_time(:millisecond))

    if not is_active_paid or current.planId not in ["nectar_boost", "royal_enterprise"] do
      conn
      |> put_status(403)
      |> json(%{
        success: false,
        error: "NECTAR_REQUIRED",
        message:
          "Free Reward Choice hanya tersedia bagi pelanggan aktif Nectar atau Royal."
      })
    else
      period_key =
        (is_map(current.rewardChoice) && current.rewardChoice[:periodKey]) ||
          DateTime.utc_now() |> DateTime.to_iso8601() |> String.slice(0, 7)

      if is_map(current.rewardChoice) and current.rewardChoice[:claimedChoiceId] do
        conn
        |> put_status(409)
        |> json(%{
          success: false,
          error: "REWARD_ALREADY_CLAIMED",
          message: "Anda sudah mengklaim hadiah pilihan pada periode langganan ini.",
          claimedChoiceId: current.rewardChoice[:claimedChoiceId]
        })
      else
        {dew_granted, new_balance} =
          case choice.id do
            id when id in ["extra_dew_80", "extra_dew_150"] ->
              Anticeil.Features.Billing.Dew.credit_paid_dew(user_id, 80)
              {80, Anticeil.Features.Billing.Dew.load_user_dew_balance(user_id)}

            "extra_boost_1" ->
              Anticeil.Features.Billing.State.persist_user_subscription_state(user_id, %{
                planId: current.planId,
                planName: current.planName,
                status: current.status,
                boostSlots: (current.boostSlots || 0) + 1,
                billingCycle: current.billingCycle || "month",
                cancelAtPeriodEnd: current.cancelAtPeriodEnd == true,
                canceledAt: current[:canceledAt],
                renewsAt: current[:renewsAt]
              })

              {0, nil}

            "gold_bee_frame" ->
              inventory_key = "community_shop_inventory_#{user_id}"
              inventory = Anticeil.Core.Kv.get(inventory_key, [])
              inventory = if is_list(inventory), do: inventory, else: []

              item = %{
                "id" => "gilded_botanical_frame",
                "name" => "Bingkai Profil Botanical Gold",
                "category" => "profile_frame",
                "purchasedAt" => Anticeil.Core.Time.now_iso(),
                "transactionId" => "reward_#{user_id}_#{period_key}",
                "paymentGateway" => "nectar_reward_choice"
              }

              Anticeil.Core.Kv.set(inventory_key, inventory ++ [item])
              {0, nil}

            _ ->
              {0, nil}
          end

        Anticeil.Core.Kv.set("nectar_reward_choice_#{user_id}", %{
          "choiceId" => choice.id,
          "periodKey" => period_key,
          "claimedAt" => Anticeil.Core.Time.now_iso()
        })

        json(conn, %{
          success: true,
          claimedChoice: choice,
          dewGranted: dew_granted,
          newBalance: new_balance,
          subscription: Anticeil.Features.Billing.State.load_user_subscription(user_id),
          message: "Hadiah \"#{choice.title}\" berhasil diklaim ke akun Anda!"
        })
      end
    end
  end
end
