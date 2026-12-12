defmodule AnticeilChatApiWeb.GiftsController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Billing.{Dew, Plans, State, Tables}

  def index(conn, _params) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        Tables.ensure_billing_tables()

        case Db.query(
               "SELECT * FROM anticeil_gifts WHERE sender_user_id = $1 OR recipient_user_id = $1 ORDER BY created_at DESC",
               [user_id]
             ) do
          {:ok, rows} ->
            count =
              case Db.query(
                     "SELECT COUNT(*)::int AS count FROM anticeil_gifts WHERE sender_user_id = $1",
                     [
                       user_id
                     ]
                   ) do
                {:ok, [%{"count" => count} | _]} -> count
                _ -> length(rows)
              end

            gifts =
              Enum.map(rows, fn r ->
                %{
                  id: r["id"],
                  code: r["code"],
                  type: r["type"],
                  title: r["title"],
                  senderUserId: r["sender_user_id"],
                  recipientEmail: r["recipient_email"],
                  recipientUserId: r["recipient_user_id"],
                  redeemed: r["redeemed"] == true,
                  redeemedAt: Time.to_js_iso(r["redeemed_at"]),
                  orderId: r["order_id"],
                  createdAt: Time.to_js_iso(r["created_at"])
                }
              end)

            json(conn, %{gifts: gifts, giftingCount: count})

          _ ->
            kv_gifts = Kv.get("billing_gifts", [])
            kv_gifts = if is_list(kv_gifts), do: kv_gifts, else: []

            filtered =
              Enum.filter(kv_gifts, fn g ->
                is_map(g) and
                  (g["senderUserId"] == user_id or g["recipientUserId"] == user_id or
                     not g["senderUserId"])
              end)

            json(conn, %{gifts: filtered, giftingCount: length(filtered)})
        end
    end
  end

  def redeem(conn, body) do
    case require_auth_user_id(conn) do
      {:error, conn} ->
        conn

      {:ok, user_id, conn} ->
        code = body["code"]

        if code in [nil, ""] do
          conn
          |> put_status(400)
          |> json(%{success: false, message: "Kode hadiah tidak boleh kosong"})
        else
          redeem_code(conn, user_id, String.upcase(String.trim(code)))
        end
    end
  end

  defp redeem_code(conn, user_id, clean_code) do
    Tables.ensure_billing_tables()
    redeemed_at = Time.now_iso()

    db_claim =
      case Db.query(
             """
             UPDATE anticeil_gifts
             SET redeemed = TRUE, redeemed_at = NOW(), recipient_user_id = $2, updated_at = NOW()
             WHERE UPPER(code) = $1 AND redeemed = FALSE
             RETURNING *
             """,
             [clean_code, user_id]
           ) do
        {:ok, [row | _]} ->
          {:claimed, row}

        {:ok, []} ->
          case Db.query("SELECT redeemed FROM anticeil_gifts WHERE UPPER(code) = $1 LIMIT 1", [
                 clean_code
               ]) do
            {:ok, [_ | _]} -> {:already_redeemed}
            _ -> {:not_found}
          end

        _ ->
          :db_unavailable
      end

    case db_claim do
      {:already_redeemed} ->
        conn
        |> put_status(400)
        |> json(%{success: false, message: "Kode hadiah ini sudah pernah diklaim sebelumnya"})

      {:not_found} ->
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Kode hadiah tidak ditemukan atau tidak valid"})

      {:claimed, row} ->
        apply_gift(conn, user_id, row, redeemed_at)

      :db_unavailable ->
        redeem_from_kv(conn, user_id, clean_code, redeemed_at)
    end
  end

  defp redeem_from_kv(conn, user_id, clean_code, redeemed_at) do
    kv_gifts = Kv.get("billing_gifts", [])
    kv_gifts = if is_list(kv_gifts), do: kv_gifts, else: []

    gift_row =
      Enum.find(kv_gifts, fn g ->
        is_map(g) and String.upcase(to_string(g["code"] || "")) == clean_code
      end)

    cond do
      is_nil(gift_row) ->
        conn
        |> put_status(404)
        |> json(%{success: false, message: "Kode hadiah tidak ditemukan atau tidak valid"})

      gift_row["redeemed"] == true ->
        conn
        |> put_status(400)
        |> json(%{success: false, message: "Kode hadiah ini sudah pernah diklaim sebelumnya"})

      true ->
        Kv.set(
          "billing_gifts",
          Enum.map(kv_gifts, fn g ->
            if g["id"] == gift_row["id"] do
              g
              |> Map.put("redeemed", true)
              |> Map.put("redeemedAt", redeemed_at)
              |> Map.put("recipientUserId", user_id)
            else
              g
            end
          end)
        )

        apply_gift(conn, user_id, gift_row, redeemed_at)
    end
  end

  defp apply_gift(conn, user_id, gift_row, redeemed_at) do
    get = fn key -> gift_row[key] end
    current_sub = State.load_user_subscription(user_id)

    gift_payload = %{
      id: get.("id"),
      code: get.("code"),
      type: get.("type"),
      title: get.("title"),
      redeemed: true,
      redeemedAt: redeemed_at
    }

    if get.("type") == "boost_1m" do
      State.persist_user_subscription_state(user_id, %{
        planId: current_sub.planId,
        planName: current_sub.planName,
        status: if(current_sub.status == "none", do: "active", else: current_sub.status),
        boostSlots: (current_sub.boostSlots || 0) + 2,
        billingCycle: current_sub.billingCycle,
        cancelAtPeriodEnd: current_sub.cancelAtPeriodEnd,
        canceledAt: current_sub[:canceledAt],
        renewsAt: current_sub[:renewsAt] || nil
      })

      json(conn, %{
        success: true,
        gift: gift_payload,
        message: "Selamat! Hadiah \"#{get.("title")}\" berhasil diklaim (+2 Colony Boost)!"
      })
    else
      plan_meta = Plans.get_subscription_plan_meta(get.("type"))
      target_plan_id = if plan_meta.planId == "free", do: "nectar_boost", else: plan_meta.planId
      target_meta = Plans.subscription_plans()[target_plan_id]
      duration_days = if get.("type") == "nectar_1y", do: 365, else: 30

      if current_sub.status == "active" and current_sub.planId != "free" do
        credit = %{
          id: "cred_#{System.system_time(:millisecond)}_#{random_suffix()}",
          planId: target_plan_id,
          planName: target_meta.planName,
          durationDays: duration_days,
          remainingDays: duration_days,
          source: "gift",
          sourceCode: get.("code"),
          status: "available",
          createdAt: Time.now_iso()
        }

        State.save_user_credit(user_id, credit)

        json(conn, %{
          success: true,
          credited: true,
          credit: credit,
          gift: gift_payload,
          message:
            "Karena langganan aktif masih berjalan, hadiah \"#{get.("title")}\" ditambahkan ke Subscription Credit Anda!"
        })
      else
        renew_date = DateTime.utc_now() |> DateTime.add(duration_days, :day)

        State.persist_user_subscription_state(user_id, %{
          planId: target_plan_id,
          planName: target_meta.planName,
          status: "active",
          boostSlots: max(current_sub.boostSlots || 0, target_meta.boostSlots),
          billingCycle: if(duration_days >= 360, do: "year", else: "month"),
          cancelAtPeriodEnd: false,
          canceledAt: nil,
          renewsAt: Time.to_js_iso(renew_date)
        })

        gift_dew_credit = Dew.credit_subscription_dew_bonus(user_id, target_plan_id, get.("id"))

        json(conn, %{
          success: true,
          gift: gift_payload,
          dewGranted: gift_dew_credit.dewGranted,
          newBalance: gift_dew_credit[:newBalance],
          message: "Selamat! Hadiah \"#{get.("title")}\" berhasil diklaim dan paket Anda aktif!"
        })
      end
    end
  end

  defp random_suffix do
    :crypto.strong_rand_bytes(3) |> Base.encode16(case: :lower) |> String.slice(0, 4)
  end
end
