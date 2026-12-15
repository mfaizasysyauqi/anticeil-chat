defmodule Anticeil.Features.Copilot.Domain.Entities.CopilotWallet do
  @moduledoc """
  Entitas dompet Copilot. Murni Elixir: struct, typespec dan konversi map.
  """

  @type t :: %__MODULE__{
          userId: String.t() | nil,
          dewBalanceSeconds: non_neg_integer(),
          warmupSecondsUsedToday: non_neg_integer(),
          warmupResetAt: String.t() | nil,
          waterSecondsUsedToday: non_neg_integer(),
          waterResetAt: String.t() | nil,
          planTier: String.t(),
          deviceHash: String.t() | nil,
          trialSecondsUsed: non_neg_integer(),
          trialCooldownUntil: String.t() | nil,
          updatedAt: String.t() | nil
        }

  defstruct [
    :userId,
    :warmupResetAt,
    :waterResetAt,
    :deviceHash,
    :trialCooldownUntil,
    :updatedAt,
    dewBalanceSeconds: 0,
    warmupSecondsUsedToday: 0,
    waterSecondsUsedToday: 0,
    planTier: "free",
    trialSecondsUsed: 0
  ]

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      userId: fetch(map, :userId),
      dewBalanceSeconds: to_int(fetch(map, :dewBalanceSeconds)),
      warmupSecondsUsedToday: to_int(fetch(map, :warmupSecondsUsedToday)),
      warmupResetAt: fetch(map, :warmupResetAt),
      waterSecondsUsedToday: to_int(fetch(map, :waterSecondsUsedToday)),
      waterResetAt: fetch(map, :waterResetAt),
      planTier: fetch(map, :planTier) || "free",
      deviceHash: fetch(map, :deviceHash),
      trialSecondsUsed: to_int(fetch(map, :trialSecondsUsed)),
      trialCooldownUntil: fetch(map, :trialCooldownUntil),
      updatedAt: fetch(map, :updatedAt)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = wallet) do
    %{
      "userId" => wallet.userId,
      "dewBalanceSeconds" => wallet.dewBalanceSeconds,
      "warmupSecondsUsedToday" => wallet.warmupSecondsUsedToday,
      "warmupResetAt" => wallet.warmupResetAt,
      "waterSecondsUsedToday" => wallet.waterSecondsUsedToday,
      "waterResetAt" => wallet.waterResetAt,
      "planTier" => wallet.planTier,
      "deviceHash" => wallet.deviceHash,
      "trialSecondsUsed" => wallet.trialSecondsUsed,
      "trialCooldownUntil" => wallet.trialCooldownUntil,
      "updatedAt" => wallet.updatedAt
    }
  end

  @spec dew_minutes(t()) :: float()
  def dew_minutes(%__MODULE__{dewBalanceSeconds: seconds}), do: Float.round(seconds / 60, 2)

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end

  defp to_int(nil), do: 0
  defp to_int(value) when is_integer(value), do: value
  defp to_int(value) when is_float(value), do: trunc(value)

  defp to_int(value) when is_binary(value) do
    case Integer.parse(value) do
      {int, _} -> int
      :error -> 0
    end
  end

  defp to_int(_), do: 0
end
