defmodule Anticeil.Features.Billing.Gateway do
  def get_midtrans_config do
    requested_production = System.get_env("AP_MIDTRANS_IS_PRODUCTION") == "true"

    server_key =
      first_env([
        if(requested_production,
          do: "AP_MIDTRANS_PRODUCTION_SERVER_KEY",
          else: "AP_MIDTRANS_SANDBOX_SERVER_KEY"
        ),
        "AP_MIDTRANS_SERVER_KEY",
        "MIDTRANS_SERVER_KEY",
        if(requested_production,
          do: "AP_MIDTRANS_SANDBOX_SERVER_KEY",
          else: "AP_MIDTRANS_PRODUCTION_SERVER_KEY"
        )
      ])

    is_production = resolve_midtrans_environment(server_key, requested_production)

    server_key =
      first_env([
        if(is_production,
          do: "AP_MIDTRANS_PRODUCTION_SERVER_KEY",
          else: "AP_MIDTRANS_SANDBOX_SERVER_KEY"
        ),
        "AP_MIDTRANS_SERVER_KEY",
        "MIDTRANS_SERVER_KEY"
      ])

    client_key =
      first_env([
        if(is_production,
          do: "AP_MIDTRANS_PRODUCTION_CLIENT_KEY",
          else: "AP_MIDTRANS_SANDBOX_CLIENT_KEY"
        ),
        "AP_MIDTRANS_CLIENT_KEY",
        "VITE_MIDTRANS_CLIENT_KEY"
      ])
      |> reject_server_key()

    %{serverKey: server_key, clientKey: client_key, isProduction: is_production}
  end

  def midtrans_server_key_candidates do
    [
      get_midtrans_config().serverKey,
      System.get_env("AP_MIDTRANS_SERVER_KEY"),
      System.get_env("MIDTRANS_SERVER_KEY"),
      System.get_env("AP_MIDTRANS_SANDBOX_SERVER_KEY"),
      System.get_env("AP_MIDTRANS_PRODUCTION_SERVER_KEY"),
      System.get_env("AP_MIDTRANS_CLIENT_KEY"),
      System.get_env("VITE_MIDTRANS_CLIENT_KEY")
    ]
    |> Enum.map(&(&1 |> to_string() |> String.trim()))
    |> Enum.filter(&String.starts_with?(&1, ["Mid-server-", "SB-Mid-server-"]))
    |> Enum.uniq()
  end

  defp resolve_midtrans_environment(server_key, requested_production) do
    cond do
      String.starts_with?(server_key, "SB-Mid-server-") -> false
      String.starts_with?(server_key, "Mid-server-") -> true
      true -> requested_production
    end
  end

  defp reject_server_key(key) do
    if String.starts_with?(key, ["Mid-server-", "SB-Mid-server-"]), do: "", else: key
  end

  defp first_env(names) do
    Enum.find_value(names, "", fn name ->
      case System.get_env(name) |> to_string() |> String.trim() do
        "" -> nil
        value -> value
      end
    end)
  end

  def resolve_gateway_name(gateway, snap_token, payment_type) do
    g = gateway |> to_string() |> String.downcase()
    tok = snap_token |> to_string() |> String.downcase()
    pt = payment_type |> to_string() |> String.downcase()

    cond do
      g == "midtrans" or String.length(tok) > 0 or pt == "midtrans" ->
        "Midtrans Snap Gateway"

      true ->
        "Anticeil Billing"
    end
  end

  def mask_account_details(type, provider, raw_account) do
    trimmed = raw_account |> to_string() |> String.trim()
    digits = String.replace(trimmed, ~r/\D/, "")
    last4 = if String.length(digits) >= 4, do: String.slice(digits, -4, 4), else: nil

    cond do
      trimmed == "" ->
        details =
          case type do
            "e-wallet" -> "#{provider || "QRIS / E-Wallet"} Terhubung"
            "card" -> "#{provider || "Kartu"} Terdaftar"
            _ -> "#{provider || "Virtual Account"} Bank"
          end

        %{details: details, last4: nil}

      type == "card" and String.length(digits) >= 4 ->
        %{
          details:
            "#{if provider, do: "#{provider} ", else: ""}•••• •••• •••• #{String.slice(digits, -4, 4)}",
          last4: last4
        }

      String.length(digits) >= 7 ->
        head = String.slice(digits, 0, min(4, String.length(digits) - 4))
        tail = String.slice(digits, -4, 4)

        %{
          details: "#{if provider, do: "#{provider} • ", else: ""}#{head}••••#{tail}",
          last4: last4
        }

      true ->
        %{details: "#{if provider, do: "#{provider} • ", else: ""}#{trimmed}", last4: last4}
    end
  end

  def midtrans_payment_codes(type, provider) do
    provider = provider |> to_string() |> String.downcase()

    case to_string(type) do
      "card" ->
        ["credit_card"]

      "bank_transfer" ->
        cond do
          String.contains?(provider, "bca") -> ["bca_va"]
          String.contains?(provider, "bni") -> ["bni_va"]
          String.contains?(provider, "bri") -> ["bri_va"]
          String.contains?(provider, "mandiri") -> ["echannel"]
          String.contains?(provider, "permata") -> ["permata_va"]
          String.contains?(provider, "cimb") -> ["cimb_va"]
          true -> []
        end

      _ ->
        cond do
          String.contains?(provider, "qris") -> ["other_qris"]
          String.contains?(provider, "gopay") -> ["gopay"]
          String.contains?(provider, "ovo") -> ["ovo"]
          String.contains?(provider, "dana") -> ["dana"]
          String.contains?(provider, "shopee") -> ["shopeepay"]
          true -> []
        end
    end
  end

  def snap_payment_options(method) when is_map(method) do
    %{
      enabledPayments:
        midtrans_payment_codes(
          method[:type] || method["type"],
          method[:provider] || method["provider"]
        )
    }
  end

  def snap_payment_options(_), do: %{enabledPayments: []}

  def check_midtrans_order_status(order_id) do
    %{serverKey: server_key, isProduction: is_production} = get_midtrans_config()

    if server_key == "" do
      %{configured: false}
    else
      auth = Base.encode64("#{server_key}:")

      endpoint =
        if is_production,
          do: "https://api.midtrans.com/v2/#{URI.encode_www_form(order_id)}/status",
          else: "https://api.sandbox.midtrans.com/v2/#{URI.encode_www_form(order_id)}/status"

      case Req.get(endpoint,
             headers: [{"accept", "application/json"}, {"authorization", "Basic #{auth}"}],
             retry: false
           ) do
        {:ok, %{body: data}} ->
          tx_status =
            String.downcase(to_string((is_map(data) && data["transaction_status"]) || ""))

          fraud_status = String.downcase(to_string((is_map(data) && data["fraud_status"]) || ""))

          %{
            configured: true,
            txStatus: tx_status,
            isPaid:
              tx_status == "settlement" or (tx_status == "capture" and fraud_status == "accept"),
            isFailed: tx_status in ["expire", "cancel", "deny", "failure"],
            paymentType: (is_map(data) && data["payment_type"]) || "midtrans",
            grossAmount: (is_map(data) && data["gross_amount"]) || nil,
            statusMessage: is_map(data) && data["status_message"],
            savedTokenId: is_map(data) && data["saved_token_id"],
            savedTokenExpiresAt: is_map(data) && data["saved_token_id_expired_at"],
            maskedCard: is_map(data) && data["masked_card"]
          }

        _ ->
          %{
            configured: true,
            txStatus: "",
            isPaid: false,
            isFailed: false,
            paymentType: "midtrans",
            grossAmount: nil,
            statusMessage: nil,
            savedTokenId: nil,
            savedTokenExpiresAt: nil,
            maskedCard: nil
          }
      end
    end
  end

  def infer_order_flags(order_id, plan_id) do
    upper = String.upcase(to_string(order_id))
    p = plan_id |> to_string() |> String.downcase()
    is_gift = String.contains?(upper, "-GFT-") or String.starts_with?(p, "gift_")
    is_shop = String.contains?(upper, "-SHP-") or String.starts_with?(p, "shop_")
    is_boost = not is_gift and (String.contains?(upper, "-BST-") or p == "colony_boost")

    boost_count =
      if is_boost do
        case Regex.run(~r/-BST-(\d+)-/, upper) do
          [_, count] -> max(1, String.to_integer(count))
          _ -> 1
        end
      else
        1
      end

    fallback_plan_id =
      cond do
        String.contains?(upper, "-ROY-") -> "royal_enterprise"
        String.contains?(upper, "-POL-") -> "nectar_basic"
        String.contains?(upper, "-BST-") -> "boost_1m"
        String.contains?(upper, "-YEA-") -> "nectar_1y"
        true -> "nectar_boost"
      end

    %{
      isGift: is_gift,
      isShop: is_shop,
      isBoost: is_boost,
      count: boost_count,
      planId: if(p == "", do: fallback_plan_id, else: p)
    }
  end

  def format_payment_method_label(payment_type, gateway) do
    raw = payment_type |> to_string() |> String.trim()
    lower = String.downcase(raw)

    cond do
      raw == "" or lower == "manual" ->
        cond do
          gateway == "midtrans" -> "Midtrans Snap"
          true -> "Menunggu Pemilihan Metode"
        end

      lower == "midtrans" ->
        "Midtrans Snap"

      lower == "qris" ->
        "QRIS"

      lower == "gopay" ->
        "GoPay"

      lower == "shopeepay" ->
        "ShopeePay"

      lower in ["bank_transfer", "echannel"] ->
        "Virtual Account Bank"

      lower == "credit_card" ->
        "Kartu Kredit / Debit"

      lower == "cstore" ->
        "Gerai Retail"

      true ->
        raw
    end
  end

  def resolve_tx_category(plan_id, description, id) do
    p = plan_id |> to_string() |> String.downcase()
    d = description |> to_string() |> String.downcase()
    oid = id |> to_string() |> String.upcase()

    cond do
      String.contains?(oid, "-BST-") or p == "colony_boost" or String.contains?(d, "boost") ->
        "boost"

      String.contains?(oid, "-GFT-") or String.starts_with?(p, "gift_") or
        String.contains?(d, "hadiah") or String.contains?(d, "gift") ->
        "gift"

      String.contains?(oid, "-SHP-") or String.starts_with?(p, "shop_") ->
        "shop"

      true ->
        "subscription"
    end
  end
end
