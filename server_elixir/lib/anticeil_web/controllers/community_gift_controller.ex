defmodule AnticeilChatApiWeb.CommunityGiftController do
  use AnticeilChatApiWeb, :controller

  import AnticeilChatApiWeb.Helpers

  alias AnticeilChatApi.Core.{Kv, Time, Users}
  alias AnticeilChatApi.Features.Billing.{Dew, Shop}
  alias AnticeilChatApi.Features.Community.Notifications.Dispatch

  def send_shop_gift(conn, body) do
    sender_id = principal_user_id(conn.assigns[:principal])

    if sender_id in ["", "default-user"] do
      conn
      |> put_status(401)
      |> json(%{error: "Unauthorized", message: "Login diperlukan untuk mengirim hadiah."})
    else
      item_id = body["itemId"]
      recipient_id = body["recipientId"]
      note = (body["note"] || "") |> to_string()

      cond do
        item_id in [nil, ""] or recipient_id in [nil, ""] ->
          conn |> put_status(400) |> json(%{message: "Item dan penerima hadiah wajib diisi."})

        to_string(recipient_id) == sender_id ->
          conn
          |> put_status(400)
          |> json(%{message: "Tidak dapat mengirim hadiah ke diri sendiri."})

        true ->
          do_send_gift(conn, sender_id, item_id, to_string(recipient_id), note)
      end
    end
  end

  defp do_send_gift(conn, sender_id, item_id, recipient_id, note) do
    item = Shop.resolve_shop_item_by_id(item_id)

    if is_nil(item) do
      conn |> put_status(404) |> json(%{message: "Item toko tidak ditemukan."})
    else
      cost_dew = to_number(get_item(item, :priceDew) || get_item(item, :priceOrbs) || 0)

      if cost_dew <= 0 or get_item(item, :allowDew) == false do
        conn
        |> put_status(400)
        |> json(%{
          error: "DEW_GIFT_UNAVAILABLE",
          message:
            "Item ini hanya tersedia untuk pembelian IDR atau tidak dapat dihadiahkan dengan Dew."
        })
      else
        :global.trans({{:gift_balance, sender_id}, self()}, fn ->
          do_spend_and_deliver(conn, sender_id, recipient_id, item, cost_dew, note)
        end)
      end
    end
  end

  defp do_spend_and_deliver(conn, sender_id, recipient_id, item, cost_dew, note) do
    spend = Dew.spend_paid_dew(sender_id, cost_dew)

    if not spend.ok do
      message =
        if spend.seasonalDewOnly do
          "Kirim hadiah Toko memakai Dew Permanen (#{spend.balance.paidDew} DEW, dibutuhkan #{cost_dew} DEW). Dew Musiman hanya untuk belanja pribadi."
        else
          "Saldo Dew Permanen tidak cukup (#{spend.balance.paidDew} DEW, dibutuhkan #{cost_dew} DEW)."
        end

      conn |> put_status(400) |> json(%{error: "INSUFFICIENT_DEW", message: message})
    else
      order_id = "GFT-#{System.system_time(:millisecond)}-#{random_hex(2)}"

      credit_result =
        Shop.credit_shop_item_purchase(%{
          targetUserId: recipient_id,
          itemId: item_id_of(item),
          orderId: order_id,
          gateway: "dew_gift"
        })

      if credit_result[:alreadyOwned] do
        Dew.credit_paid_dew(sender_id, cost_dew)

        conn
        |> put_status(409)
        |> json(%{message: "Penerima sudah memiliki item ini di inventarisnya."})
      else
        sender_profile = Users.get_db_user_profile(sender_id)
        sender_kv = Kv.get("user_profile_kv_#{sender_id}", nil)

        sender_name =
          (sender_profile && sender_profile.name) ||
            (is_map(sender_kv) && sender_kv["displayName"]) || "Teman Anticeil"

        item_name = get_item(item, :name)

        gift_record = %{
          "id" => order_id,
          "type" => "shop_item",
          "itemId" => item_id_of(item),
          "title" => item_name,
          "senderUserId" => sender_id,
          "senderName" => sender_name,
          "recipientUserId" => recipient_id,
          "note" => String.slice(note, 0, 200),
          "createdAt" => Time.now_iso()
        }

        gifts_key = "billing_gifts_#{recipient_id}"
        existing_gifts = Kv.get(gifts_key, [])
        existing_gifts = if is_list(existing_gifts), do: existing_gifts, else: []
        Kv.set(gifts_key, Enum.take([gift_record | existing_gifts], 50))

        Dispatch.dispatch_user_notifications(%{
          recipientIds: [recipient_id],
          actorId: sender_id,
          actorName: sender_name,
          actorAvatar:
            (sender_profile && sender_profile[:avatar]) ||
              (is_map(sender_kv) && sender_kv["avatarUrl"]) || nil,
          type: "activity",
          title: "Hadiah Toko dari #{sender_name}",
          summary:
            "#{sender_name} mengirimkan hadiah \"#{item_name}\"#{if note != "", do: " dengan catatan: \"#{note}\"", else: "!"}"
        })

        json(conn, %{
          success: true,
          gift: gift_record,
          item: credit_result[:item] || item,
          remainingDew: spend.balance.paidDew,
          newBalance: spend.balance
        })
      end
    end
  end

  def enterprise_inquiry(conn, body) do
    user_id = principal_user_id(conn.assigns[:principal])
    company_name = body["companyName"] |> to_string() |> String.trim()
    contact_email = body["email"] |> to_string() |> String.trim()

    if company_name == "" or contact_email == "" do
      conn
      |> put_status(400)
      |> json(%{message: "Nama organisasi dan email kontak wajib diisi."})
    else
      inquiry = %{
        "id" => "ent_#{System.system_time(:millisecond)}_#{random_hex(2)}",
        "userId" => user_id,
        "companyName" => company_name,
        "email" => contact_email,
        "seats" => max(1, to_number(body["seats"]) || 25),
        "notes" => String.slice(to_string(body["notes"] || ""), 0, 1000),
        "status" => "submitted",
        "createdAt" => Time.now_iso()
      }

      all_inquiries = Kv.get("billing_enterprise_inquiries", [])
      all_inquiries = if is_list(all_inquiries), do: all_inquiries, else: []
      Kv.set("billing_enterprise_inquiries", Enum.take([inquiry | all_inquiries], 200))

      json(conn, %{success: true, inquiryId: inquiry["id"], inquiry: inquiry})
    end
  end

  defp item_id_of(item), do: get_item(item, :id)

  defp get_item(item, key) do
    cond do
      Map.has_key?(item, key) -> item[key]
      Map.has_key?(item, to_string(key)) -> item[to_string(key)]
      true -> nil
    end
  end

  defp to_number(value) when is_number(value), do: value

  defp to_number(value) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> 0
    end
  end

  defp to_number(_), do: 0

  defp random_hex(bytes), do: :crypto.strong_rand_bytes(bytes) |> Base.encode16(case: :lower)
end
