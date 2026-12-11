defmodule AnticeilChatApi.Features.Copilot.Utils do
  alias AnticeilChatApi.Features.Copilot.Types

  def map_subscription_to_copilot_tier(plan_id) do
    case String.downcase(to_string(plan_id || "")) do
      clean when clean in ["royal_enterprise", "royal"] -> "royal"
      clean when clean in ["nectar_boost", "nectar"] -> "nectar"
      clean when clean in ["nectar_basic", "pollen"] -> "pollen"
      _ -> "free"
    end
  end

  def normalize_device_hash(raw) do
    clean = raw |> to_string() |> String.trim()

    cond do
      clean == "" -> nil
      Regex.match?(~r/^[a-f0-9]{64}$/i, clean) -> String.downcase(clean)
      true -> :crypto.hash(:sha256, clean) |> Base.encode16(case: :lower)
    end
  end

  def get_dew_rate_per_minute(mode) do
    case mode do
      "warm_up" -> 0
      "interview" -> 0.5
      _ -> 1.0
    end
  end

  def has_tier_access(user_tier, required_tier) do
    Map.get(Types.tier_rank(), user_tier, 0) >= Map.get(Types.tier_rank(), required_tier, 0)
  end

  def sanitize_groq_lang(raw) do
    clean = raw |> to_string() |> String.trim() |> String.downcase()
    if Regex.match?(~r/^[a-z]{2}$/, clean), do: clean, else: nil
  end
end
