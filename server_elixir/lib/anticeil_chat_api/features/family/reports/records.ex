defmodule AnticeilChatApi.Features.Family.Reports.Records do
  alias AnticeilChatApi.Core.{Db, Kv, Time}
  alias AnticeilChatApi.Features.Family.Shared

  def load_purchases(target_member_id, since_iso) do
    from_tx =
      case Db.query(
             """
             SELECT id, plan_id, description, amount, currency, status, payment_type, created_at
             FROM anticeil_billing_transactions
             WHERE user_id = $1
               AND LOWER(status) = ANY($2::text[])
               AND created_at >= $3::timestamptz
             ORDER BY created_at DESC
             LIMIT 50
             """,
             [
               target_member_id,
               Shared.settled_statuses(),
               AnticeilChatApi.Features.Family.Utils.to_db_time(since_iso)
             ]
           ) do
        {:ok, rows} ->
          Enum.map(rows, fn tx ->
            plan_id = String.downcase(to_string(tx["plan_id"] || ""))
            tx_id = to_string(tx["id"] || "")

            %{
              id: tx["id"],
              title: tx["description"],
              planId: tx["plan_id"],
              amount: to_number(tx["amount"]),
              currency: tx["currency"] || "IDR",
              isSubscription:
                not String.starts_with?(plan_id, "shop_") and not String.contains?(tx_id, "-SHP-") and
                  not String.contains?(tx_id, "-GFT-") and plan_id != "colony_boost",
              purchasedAt: (tx["created_at"] && Time.to_js_iso(tx["created_at"])) || since_iso
            }
          end)

        _ ->
          []
      end

    from_kv =
      case Kv.get("billing_transactions_#{target_member_id}", []) do
        list when is_list(list) ->
          Enum.flat_map(list, fn tx ->
            p_at = tx["createdAt"] && Time.to_js_iso(tx["createdAt"])
            status = String.downcase(to_string(tx["status"] || ""))
            plan_id = String.downcase(to_string(tx["planId"] || ""))
            tx_id = to_string(tx["id"] || "")

            if p_at != nil and p_at >= since_iso and status in Shared.settled_statuses() and
                 not Enum.any?(from_tx, &(&1.id == tx["id"])) do
              [
                %{
                  id: tx["id"],
                  title: tx["description"] || tx["planId"],
                  planId: tx["planId"],
                  amount: to_number(tx["amount"]),
                  currency: tx["currency"] || "IDR",
                  isSubscription:
                    not String.starts_with?(plan_id, "shop_") and
                      not String.contains?(tx_id, "-SHP-") and
                      not String.contains?(tx_id, "-GFT-") and plan_id != "colony_boost",
                  purchasedAt: p_at
                }
              ]
            else
              []
            end
          end)

        _ ->
          []
      end

    from_shop =
      case Kv.get("community_shop_inventory_#{target_member_id}", []) do
        list when is_list(list) ->
          purchases = from_tx ++ from_kv

          Enum.flat_map(list, fn item ->
            p_at = item["purchasedAt"] && Time.to_js_iso(item["purchasedAt"])

            if p_at != nil and p_at >= since_iso and
                 not Enum.any?(purchases, &(&1.id == item["transactionId"])) do
              is_dew = (item["priceDew"] || item["priceOrbs"]) && not item["priceIdr"]

              [
                %{
                  id: item["transactionId"] || item["id"],
                  title: item["name"] || item["id"],
                  planId: "shop_#{item["id"]}",
                  amount:
                    if(is_dew,
                      do: to_number(item["priceDew"] || item["priceOrbs"]),
                      else: to_number(item["priceIdr"])
                    ),
                  currency: if(is_dew, do: "DEW", else: "IDR"),
                  isSubscription: false,
                  purchasedAt: p_at
                }
              ]
            else
              []
            end
          end)

        _ ->
          []
      end

    (from_tx ++ from_kv ++ from_shop)
    |> Enum.sort_by(& &1.purchasedAt, :desc)
  end

  def load_gifts_received(target_member_id, since_iso) do
    case Db.query(
           """
           SELECT g.id, g.type, g.title, g.sender_user_id, g.redeemed_at, g.created_at,
                  ui."firstName", ui."lastName", u.username
           FROM anticeil_gifts g
           LEFT JOIN "user" u ON u.id = g.sender_user_id
           LEFT JOIN "user_identity" ui ON u."identityId" = ui.id
           WHERE g.recipient_user_id = $1
             AND COALESCE(g.redeemed_at, g.created_at) >= $2::timestamptz
           ORDER BY COALESCE(g.redeemed_at, g.created_at) DESC
           LIMIT 30
           """,
           [target_member_id, AnticeilChatApi.Features.Family.Utils.to_db_time(since_iso)]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn g ->
          sender_name =
            case [g["firstName"], g["lastName"]]
                 |> Enum.reject(&(&1 in [nil, ""]))
                 |> Enum.join(" ")
                 |> String.trim() do
              "" -> if(g["username"], do: "@#{g["username"]}", else: "Teman Anticeil")
              name -> name
            end

          %{
            id: g["id"],
            title: g["title"],
            type: g["type"],
            senderName: sender_name,
            receivedAt:
              ((g["redeemed_at"] || g["created_at"]) &&
                 Time.to_js_iso(g["redeemed_at"] || g["created_at"])) || since_iso
          }
        end)

      _ ->
        case Kv.get("billing_gifts_#{target_member_id}", []) do
          list when is_list(list) ->
            list
            |> Enum.filter(&(&1["createdAt"] in [nil, ""] or &1["createdAt"] >= since_iso))
            |> Enum.take(30)
            |> Enum.map(fn g ->
              %{
                id: g["id"],
                title: g["title"] || g["name"] || "Hadiah Anticeil",
                type: g["type"] || "shop",
                senderName: g["senderName"] || "Teman Anticeil",
                receivedAt: g["receivedAt"] || g["createdAt"] || since_iso
              }
            end)

          _ ->
            []
        end
    end
  end

  def load_shared_reports(target_member_id, since_iso) do
    case Db.query(
           """
           SELECT * FROM anticeil_family_shared_reports
           WHERE reporter_teen_id = $1 AND share_with_guardian = TRUE AND created_at >= $2::timestamptz
           ORDER BY created_at DESC LIMIT 30
           """,
           [target_member_id, AnticeilChatApi.Features.Family.Utils.to_db_time(since_iso)]
         ) do
      {:ok, rows} ->
        Enum.map(rows, fn r ->
          %{
            id: r["id"],
            reporterTeenId: r["reporter_teen_id"],
            category: r["category"],
            targetSummary: r["target_summary"],
            reason: r["reason"],
            shareWithGuardian: r["share_with_guardian"] == true,
            status: r["status"] || "submitted",
            createdAt: (r["created_at"] && Time.to_js_iso(r["created_at"])) || since_iso
          }
        end)

      _ ->
        case Kv.get("family_reports_kv_#{target_member_id}", []) do
          list when is_list(list) ->
            Enum.filter(list, &(&1["shareWithGuardian"] and &1["createdAt"] >= since_iso))

          _ ->
            []
        end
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
end
