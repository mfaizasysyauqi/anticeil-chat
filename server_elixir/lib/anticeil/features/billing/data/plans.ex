defmodule Anticeil.Features.Billing.Plans do
  alias Anticeil.Core.{Db, Kv, Time}

  @subscription_plans %{
    "free" => %{
      planId: "free",
      planName: "Anticeil Free Tier",
      monthlyPriceIdr: 0,
      yearlyPriceIdr: 0,
      boostSlots: 0,
      dewBonus: 0,
      perks: [
        "Akses chat standar, 20 Terjemahan Pesan/hari & media tersimpan 90 hari",
        "Upload file hingga 25MB",
        "Streaming HD 720p 30fps",
        "1 GB Antapps Storage",
        "20 Kredit AI Atlas / hari",
        "Interview Copilot: 15 mnt/hari Warm-up & semua suara Kokoro"
      ]
    },
    "nectar_basic" => %{
      planId: "nectar_basic",
      planName: "Pollen Tier",
      monthlyPriceIdr: 29_000,
      yearlyPriceIdr: 290_000,
      boostSlots: 0,
      dewBonus: 50,
      perks: [
        "Media Chat 90 hari (dijeda saat aktif), Translate unlimited + Auto-Translate DM/Group DM",
        "10 GB Antapps Storage (retensi 90 hari, dijeda selama plan aktif)",
        "Custom Emojis di semua colony & Super Reactions tanpa batas",
        "Streaming HD 720p 60fps",
        "Tema & ikon aplikasi tier Pollen, memori Atlas 150 item (40K token) & 10 jadwal otomatis",
        "100 Kredit AI Atlas / hari & Badge Pollen",
        "Interview Copilot: Warm-up Unlimited & +50 Honey Dew per pembelian (hingga 100 mnt)"
      ]
    },
    "nectar_boost" => %{
      planId: "nectar_boost",
      planName: "Nectar Tier",
      monthlyPriceIdr: 85_000,
      yearlyPriceIdr: 850_000,
      boostSlots: 2,
      dewBonus: 200,
      perks: [
        "Upload 1GB, Streaming 4K 60fps & Auto-Translate DM/Group DM",
        "50 GB Antapps Storage (retensi 90 hari, dijeda selama plan aktif)",
        "Custom Emojis lintas colony, Super Reactions, Custom Banner & GIF",
        "2x Colony Boost gratis (buka Auto-Translate Colony), Media Chat 90 hari (dijeda saat aktif) & Free Reward Choice",
        "1 slot Voice Cloning, tema & ikon Pollen+Nectar, 500 memori (150K token) & 50 jadwal otomatis",
        "500 Kredit AI Atlas / hari & pesan hingga 4.000 karakter",
        "BYOK: API key provider sendiri (disimpan lokal di perangkat)",
        "Interview Copilot: Warm-up Unlimited, +200 Honey Dew per pembelian & diskon 15% Honey Dew"
      ]
    },
    "royal_enterprise" => %{
      planId: "royal_enterprise",
      planName: "Royal Tier",
      monthlyPriceIdr: 499_000,
      yearlyPriceIdr: 4_990_000,
      boostSlots: 10,
      dewBonus: 1000,
      perks: [
        "Corporate SSO (SAML/OIDC) & JIT Domain + Audit Log 365 Hari",
        "200 GB Antapps Storage (retensi 90 hari, dijeda selama plan aktif)",
        "Upload hingga 10GB per file, Streaming 4K 60fps (fair use, hingga 8 Mbps), Auto-Translate DM & Dedicated SLA 99.9%",
        "10x Colony Boosts gratis (buka Auto-Translate semua Colony), Media Chat 90 hari (dijeda saat aktif) & Badge Sovereign Crown",
        "Semua tema & ikon, 2.000 memori (600K token), 200 jadwal & pesan 4.000 karakter",
        "BYOK, Free Reward Choice bulanan & aktivasi Royal Colony Tier",
        "1.000 Kredit AI Atlas / hari + Saldo Dew",
        "Interview Copilot: Custom Voice Cloning (2 slot), +1.000 Honey Dew per pembelian & diskon 15% Honey Dew"
      ]
    }
  }

  @plan_dew_rewards %{
    "nectar_basic" => 50,
    "nectar_boost" => 200,
    "nectar_1y" => 1800,
    "royal_enterprise" => 1000
  }

  @daily_ai_credits %{
    "free" => 20,
    "nectar_basic" => 100,
    "nectar_boost" => 500,
    "royal_enterprise" => 1000
  }

  @memory_limits %{
    "free" => %{maxItems: 25, maxTokens: 8_000},
    "nectar_basic" => %{maxItems: 150, maxTokens: 40_000},
    "nectar_boost" => %{maxItems: 500, maxTokens: 150_000},
    "royal_enterprise" => %{maxItems: 2_000, maxTokens: 600_000}
  }

  @storage_limits %{
    "free" => %{quotaBytes: 1_073_741_824, retentionDays: 90},
    "nectar_basic" => %{quotaBytes: 10_737_418_240, retentionDays: 90},
    "nectar_boost" => %{quotaBytes: 53_687_091_200, retentionDays: 90},
    "royal_enterprise" => %{quotaBytes: 214_748_364_800, retentionDays: 90}
  }

  @schedule_limits %{
    "free" => %{maxItems: 3, minIntervalMinutes: 1_440, maxRunsPerDay: 3},
    "nectar_basic" => %{maxItems: 10, minIntervalMinutes: 60, maxRunsPerDay: 24},
    "nectar_boost" => %{maxItems: 50, minIntervalMinutes: 15, maxRunsPerDay: 120},
    "royal_enterprise" => %{maxItems: 200, minIntervalMinutes: 5, maxRunsPerDay: 500}
  }

  def subscription_plans, do: @subscription_plans
  def plan_dew_rewards, do: @plan_dew_rewards
  def daily_ai_credits_by_plan, do: @daily_ai_credits

  def get_subscription_plan_meta(plan_id) do
    normalized = String.downcase(to_string(plan_id || ""))

    cond do
      normalized in ["royal_enterprise", "royal"] -> @subscription_plans["royal_enterprise"]
      normalized in ["nectar_boost", "nectar", "nectar_1y"] -> @subscription_plans["nectar_boost"]
      normalized in ["nectar_basic", "pollen", "pollen_1m"] -> @subscription_plans["nectar_basic"]
      true -> @subscription_plans["free"]
    end
  end

  def get_effective_user_plan(user_id) do
    if user_id in [nil, "", "me", "default-user"] do
      "free"
    else
      row =
        case Db.query(
               "SELECT plan_id, status, renews_at FROM anticeil_user_subscriptions WHERE user_id = $1 LIMIT 1",
               [user_id]
             ) do
          {:ok, [row | _]} -> row
          _ -> Kv.get("user_subscription_#{user_id}", nil)
        end

      if is_nil(row) do
        "free"
      else
        status = String.downcase(to_string(row["status"] || ""))
        renews_at = row["renews_at"] || row["renewsAt"]
        renew_ms = Time.parse_ms(renews_at)

        still_entitled =
          status == "active" or
            (status == "canceled" and renew_ms > System.system_time(:millisecond))

        if still_entitled do
          get_subscription_plan_meta(row["plan_id"] || row["planId"]).planId
        else
          "free"
        end
      end
    end
  end

  def get_max_message_chars_for_plan(plan_id) do
    case get_subscription_plan_meta(plan_id).planId do
      "nectar_boost" -> 4000
      "royal_enterprise" -> 4000
      _ -> 2000
    end
  end

  def get_memory_limits_for_plan(plan_id) do
    Map.get(@memory_limits, get_subscription_plan_meta(plan_id).planId, @memory_limits["free"])
  end

  def get_storage_limits_for_plan(plan_id) do
    Map.get(@storage_limits, get_subscription_plan_meta(plan_id).planId, @storage_limits["free"])
  end

  def storage_limits, do: @storage_limits

  def get_schedule_limits_for_plan(plan_id) do
    Map.get(
      @schedule_limits,
      get_subscription_plan_meta(plan_id).planId,
      @schedule_limits["free"]
    )
  end

  def get_max_upload_bytes_for_plan(plan_id, colony_boost_tier \\ 0) do
    normalized = get_subscription_plan_meta(plan_id).planId

    boost_limit =
      cond do
        colony_boost_tier >= 3 -> 100 * 1024 * 1024
        colony_boost_tier >= 2 -> 50 * 1024 * 1024
        true -> 0
      end

    if normalized == "royal_enterprise" do
      10 * 1024 * 1024 * 1024
    else
      personal_limit =
        case normalized do
          "nectar_boost" -> 1024 * 1024 * 1024
          "nectar_basic" -> 50 * 1024 * 1024
          _ -> 25 * 1024 * 1024
        end

      max(personal_limit, boost_limit)
    end
  end

  def get_daily_ai_credits_limit_for_plan(plan_id) do
    Map.get(@daily_ai_credits, get_subscription_plan_meta(plan_id).planId, 20)
  end
end
