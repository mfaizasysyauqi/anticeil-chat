defmodule AnticeilChatApiWeb.BillingController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Billing.{Dew, Plans, State}

  def get_subscription(conn, _params) do
    with_authed(conn, fn user_id, conn ->
      json(conn, State.load_user_subscription(user_id))
    end)
  end

  def create_subscription(conn, body) do
    with_authed(conn, fn user_id, conn ->
      requested_plan = to_string(body["planId"] || "free")

      if requested_plan != "free" do
        conn
        |> put_status(400)
        |> json(%{
          success: false,
          error: "PAYMENT_VERIFICATION_REQUIRED",
          message:
            "Aktivasi langganan berbayar memerlukan verifikasi pembayaran Mayar/Midtrans atau klaim kredit."
        })
      else
        State.persist_user_subscription_state(user_id, %{
          planId: "free",
          planName: Plans.subscription_plans()["free"].planName,
          status: "none",
          boostSlots: 0,
          billingCycle: "month",
          cancelAtPeriodEnd: false,
          canceledAt: Time.now_iso(),
          renewsAt: nil
        })

        json(conn, State.load_user_subscription(user_id))
      end
    end)
  end

  def cancel_subscription(conn, body) do
    with_authed(conn, fn user_id, conn ->
      current = State.load_user_subscription(user_id)
      immediate = body["immediate"] == true
      now_iso = Time.now_iso()
      renew_ms = current[:renewsAt] |> Time.parse_ms()
      has_future_period = renew_ms > System.system_time(:millisecond)

      if not immediate and current.planId != "free" and has_future_period do
        State.persist_user_subscription_state(user_id, %{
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
        State.persist_user_subscription_state(user_id, %{
          planId: "free",
          planName: Plans.subscription_plans()["free"].planName,
          status: "none",
          boostSlots: 0,
          billingCycle: "month",
          cancelAtPeriodEnd: false,
          canceledAt: now_iso,
          renewsAt: nil
        })
      end

      json(conn, State.load_user_subscription(user_id))
    end)
  end

  def resume_subscription(conn, _body) do
    with_authed(conn, fn user_id, conn ->
      current = State.load_user_subscription(user_id)
      renew_ms = current[:renewsAt] |> Time.parse_ms()

      if current.planId == "free" or renew_ms <= System.system_time(:millisecond) do
        conn
        |> put_status(400)
        |> json(%{
          success: false,
          message: "Tidak ada langganan dibatalkan yang masih aktif periodenya untuk dilanjutkan."
        })
      else
        State.persist_user_subscription_state(user_id, %{
          planId: current.planId,
          planName: current.planName,
          status: "active",
          boostSlots: current.boostSlots,
          billingCycle: current.billingCycle,
          cancelAtPeriodEnd: false,
          canceledAt: nil,
          renewsAt: current[:renewsAt]
        })

        json(conn, State.load_user_subscription(user_id))
      end
    end)
  end

  def reward_choice(conn, body) do
    with_authed(conn, fn user_id, conn ->
      choice_id = body["choiceId"] |> to_string() |> String.trim()
      choice = Enum.find(State.nectar_reward_choices(), &(&1.id == choice_id))

      if is_nil(choice) do
        conn |> put_status(400) |> json(%{success: false, message: "Pilihan hadiah tidak valid."})
      else
        apply_reward_choice(conn, user_id, choice)
      end
    end)
  end

  defp apply_reward_choice(conn, user_id, choice) do
    current = State.load_user_subscription(user_id)
    renew_ms = current[:renewsAt] |> Time.parse_ms()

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
          "Free Reward Choice hanya tersedia bagi pelanggan aktif Nectar atau Royal Enterprise."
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
              Dew.credit_paid_dew(user_id, 80)
              {80, Dew.load_user_dew_balance(user_id)}

            "extra_boost_1" ->
              State.persist_user_subscription_state(user_id, %{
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
              inventory = Kv.get(inventory_key, [])
              inventory = if is_list(inventory), do: inventory, else: []

              item = %{
                "id" => "gilded_botanical_frame",
                "name" => "Bingkai Profil Botanical Gold",
                "category" => "profile_frame",
                "purchasedAt" => Time.now_iso(),
                "transactionId" => "reward_#{user_id}_#{period_key}",
                "paymentGateway" => "nectar_reward_choice"
              }

              Kv.set(inventory_key, inventory ++ [item])
              {0, nil}

            _ ->
              {0, nil}
          end

        Kv.set("nectar_reward_choice_#{user_id}", %{
          "choiceId" => choice.id,
          "periodKey" => period_key,
          "claimedAt" => Time.now_iso()
        })

        json(conn, %{
          success: true,
          claimedChoice: choice,
          dewGranted: dew_granted,
          newBalance: new_balance,
          subscription: State.load_user_subscription(user_id),
          message: "Hadiah \"#{choice.title}\" berhasil diklaim ke akun Anda!"
        })
      end
    end
  end

  def credits(conn, _params) do
    with_authed(conn, fn user_id, conn ->
      credits = State.load_user_credits(user_id)

      json(conn, %{
        credits: credits,
        availableCount: Enum.count(credits, &(&1.status == "available"))
      })
    end)
  end

  def apply_credit(conn, %{"id" => id}) do
    with_authed(conn, fn user_id, conn ->
      {target, consumed_in_db} = claim_credit_in_db(id, user_id)

      target =
        cond do
          target != nil ->
            target

          consumed_in_db ->
            credits = State.load_user_credits(user_id)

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
            credits = State.load_user_credits(user_id)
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
    case Db.query(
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
          durationDays: max(30, to_int(row["duration_days"], 30)),
          remainingDays: max(30, to_int(row["duration_days"], 30)),
          source: row["source"] || "gift",
          sourceCode: row["source_code"] || nil,
          status: "consumed",
          redeemedAt: Time.to_js_iso(row["redeemed_at"]) || Time.now_iso(),
          createdAt: Time.to_js_iso(row["created_at"]) || Time.now_iso()
        }

        {target, true}

      _ ->
        {nil, true}
    end
  rescue
    _ -> {nil, false}
  end

  defp activate_credit(conn, user_id, target) do
    current = State.load_user_subscription(user_id)
    plan_meta = Plans.get_subscription_plan_meta(target.planId)
    resolved_plan_id = if plan_meta.planId == "free", do: "nectar_boost", else: plan_meta.planId
    resolved_meta = Plans.subscription_plans()[resolved_plan_id]
    add_ms = target.remainingDays * 24 * 60 * 60 * 1000
    now_ms = System.system_time(:millisecond)
    new_renew_ms = now_ms + add_ms
    current_renew_ms = current[:renewsAt] |> Time.parse_ms()

    new_renew_ms =
      if current.status == "active" and current.planId != "free" and current_renew_ms > now_ms do
        if current.planId == resolved_plan_id do
          current_renew_ms + add_ms
        else
          leftover_days = div(current_renew_ms - now_ms, 24 * 60 * 60 * 1000)

          if leftover_days >= 1 do
            State.save_user_credit(user_id, %{
              id: "cred_sw_#{System.system_time(:millisecond)}",
              planId: current.planId,
              planName: current.planName,
              durationDays: leftover_days,
              remainingDays: leftover_days,
              source: "plan_switch",
              sourceCode: nil,
              status: "available",
              createdAt: Time.now_iso()
            })
          end

          new_renew_ms
        end
      else
        new_renew_ms
      end

    consumed_credit = %{target | remainingDays: 0, status: "consumed", redeemedAt: Time.now_iso()}
    State.save_user_credit(user_id, consumed_credit)

    State.persist_user_subscription_state(user_id, %{
      planId: resolved_plan_id,
      planName: resolved_meta.planName,
      status: "active",
      boostSlots: max(current.boostSlots || 0, resolved_meta.boostSlots),
      billingCycle: if(target.durationDays >= 360, do: "year", else: "month"),
      cancelAtPeriodEnd: false,
      canceledAt: nil,
      renewsAt: Time.to_js_iso(DateTime.from_unix!(new_renew_ms, :millisecond))
    })

    dew_credit =
      Dew.credit_subscription_dew_bonus(user_id, resolved_plan_id, "credit_#{target.id}")

    updated_sub = State.load_user_subscription(user_id)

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

  def payment_methods(conn, _params) do
    with_authed(conn, fn user_id, conn -> json(conn, State.load_user_payment_methods(user_id)) end)
  end

  def create_payment_method(conn, body) do
    with_authed(conn, fn user_id, conn ->
      type =
        if body["type"] in ["e-wallet", "bank_transfer", "card"],
          do: body["type"],
          else: "e-wallet"

      provider = body["provider"] |> to_string() |> String.trim()

      raw_account =
        (body["accountNumber"] || body["details"] || "") |> to_string() |> String.trim()

      custom_name = body["name"] |> to_string() |> String.trim()

      cond do
        provider == "" and custom_name == "" ->
          conn
          |> put_status(400)
          |> json(%{success: false, message: "Nama atau penyedia metode pembayaran wajib diisi."})

        raw_account == "" ->
          conn
          |> put_status(400)
          |> json(%{
            success: false,
            message: "Nomor akun, VA, e-wallet, atau 4 digit terakhir kartu wajib diisi."
          })

        true ->
          %{details: details, last4: last4} =
            AnticeilChatApi.Features.Billing.Gateway.mask_account_details(
              type,
              provider,
              raw_account
            )

          name = if custom_name == "", do: provider || "Metode Pembayaran", else: custom_name
          existing = State.load_user_payment_methods(user_id)
          is_default = body["isDefault"] == true or existing == []

          new_method = %{
            id: "pm_#{System.system_time(:millisecond)}_#{random_suffix()}",
            name: name,
            type: type,
            provider: if(provider == "", do: nil, else: provider),
            details: details,
            last4: last4,
            isDefault: is_default,
            createdAt: Time.now_iso()
          }

          case insert_payment_method(user_id, new_method, is_default) do
            :ok ->
              conn |> put_status(201) |> json(new_method)

            :error ->
              key = "billing_payment_methods_#{user_id}"

              updated =
                if is_default,
                  do: Enum.map(existing, &Map.put(&1, :isDefault, false)),
                  else: existing

              Kv.set(key, [new_method | updated])
              conn |> put_status(201) |> json(new_method)
          end
      end
    end)
  end

  defp insert_payment_method(user_id, method, is_default) do
    if is_default do
      Db.query(
        "UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1",
        [
          user_id
        ]
      )
    end

    case Db.query(
           """
           INSERT INTO anticeil_payment_methods (id, user_id, name, type, provider, details, last4, is_default)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           """,
           [
             method.id,
             user_id,
             method.name,
             method.type,
             method.provider,
             method.details,
             method.last4,
             is_default
           ]
         ) do
      {:ok, _} -> :ok
      _ -> :error
    end
  end

  def update_payment_method(conn, %{"id" => id} = body) do
    with_authed(conn, fn user_id, conn ->
      existing = State.load_user_payment_methods(user_id)
      target = Enum.find(existing, &(&1.id == id))

      if is_nil(target) do
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Metode pembayaran tidak ditemukan."})
      else
        next_name =
          if is_binary(body["name"]) and String.trim(body["name"]) != "",
            do: String.trim(body["name"]),
            else: target.name

        next_details =
          if is_binary(body["details"]) and String.trim(body["details"]) != "",
            do: String.trim(body["details"]),
            else: target.details

        next_default =
          cond do
            body["isDefault"] == true -> true
            body["isDefault"] == false -> false
            true -> target.isDefault
          end

        db_result =
          with {:ok, _} <- maybe_unset_defaults(user_id, next_default) do
            Db.query(
              """
              UPDATE anticeil_payment_methods
              SET name = $3, details = $4, is_default = $5, updated_at = NOW()
              WHERE id = $1 AND user_id = $2
              """,
              [id, user_id, next_name, next_details, next_default]
            )
          end

        case db_result do
          {:ok, _} ->
            :ok

          _ ->
            key = "billing_payment_methods_#{user_id}"

            updated =
              Enum.map(existing, fn p ->
                cond do
                  p.id == id ->
                    %{p | name: next_name, details: next_details, isDefault: next_default}

                  next_default ->
                    %{p | isDefault: false}

                  true ->
                    p
                end
              end)

            Kv.set(key, updated)
        end

        refreshed = State.load_user_payment_methods(user_id)

        json(
          conn,
          Enum.find(refreshed, &(&1.id == id)) ||
            %{
              target
              | name: next_name,
                details: next_details,
                isDefault: next_default
            }
        )
      end
    end)
  end

  defp maybe_unset_defaults(user_id, true) do
    Db.query(
      "UPDATE anticeil_payment_methods SET is_default = FALSE, updated_at = NOW() WHERE user_id = $1",
      [
        user_id
      ]
    )
  end

  defp maybe_unset_defaults(_user_id, _), do: {:ok, nil}

  def delete_payment_method(conn, %{"id" => id}) do
    with_authed(conn, fn user_id, conn ->
      existing = State.load_user_payment_methods(user_id)
      target = Enum.find(existing, &(&1.id == id))

      if is_nil(target) do
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Metode pembayaran tidak ditemukan."})
      else
        remaining = Enum.reject(existing, &(&1.id == id))
        promote_id = if target.isDefault and remaining != [], do: hd(remaining).id, else: nil

        case Db.query("DELETE FROM anticeil_payment_methods WHERE id = $1 AND user_id = $2", [
               id,
               user_id
             ]) do
          {:ok, _} ->
            if promote_id do
              Db.query(
                "UPDATE anticeil_payment_methods SET is_default = TRUE, updated_at = NOW() WHERE id = $1 AND user_id = $2",
                [promote_id, user_id]
              )
            end

            :ok

          _ ->
            Kv.set(
              "billing_payment_methods_#{user_id}",
              Enum.map(remaining, fn p ->
                if p.id == promote_id, do: %{p | isDefault: true}, else: p
              end)
            )
        end

        json(conn, %{success: true, id: id})
      end
    end)
  end

  def transactions(conn, params) do
    with_authed(conn, fn user_id, conn ->
      list = State.load_user_transactions(user_id)
      category = (params["category"] || "all") |> String.downcase()
      search = (params["search"] || "") |> String.trim() |> String.downcase()

      filtered =
        Enum.filter(list, fn tx ->
          category_ok = category == "all" or tx.category == category

          search_ok =
            if search == "" do
              true
            else
              hay =
                "#{tx.id} #{tx.description} #{tx.paymentMethod} #{tx.gateway} #{tx.invoiceNumber}"
                |> String.downcase()

              String.contains?(hay, search)
            end

          category_ok and search_ok
        end)

      json(conn, filtered)
    end)
  end

  defp with_authed(conn, fun) do
    case require_auth_user_id(conn) do
      {:error, conn} -> conn
      {:ok, user_id, conn} -> fun.(user_id, conn)
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end

  defp to_int(value, default) do
    case value do
      nil ->
        default

      int when is_integer(int) ->
        int

      float when is_float(float) ->
        trunc(float)

      binary when is_binary(binary) ->
        case Integer.parse(binary) do
          {int, _} -> int
          :error -> default
        end

      _ ->
        default
    end
  end
end
