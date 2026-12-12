defmodule Anticeil.Features.Billing.Domain.Entities.Subscription do
  @moduledoc """
  Entitas langganan pengguna. Murni Elixir: struct, typespec dan konversi map
  tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  @type t :: %__MODULE__{
          plan_id: String.t(),
          plan_name: String.t(),
          status: String.t(),
          boost_slots: non_neg_integer(),
          billing_cycle: String.t(),
          cancel_at_period_end: boolean(),
          canceled_at: String.t() | nil,
          renews_at: String.t() | nil
        }

  defstruct plan_id: "free",
            plan_name: "Anticeil Free Tier",
            status: "none",
            boost_slots: 0,
            billing_cycle: "month",
            cancel_at_period_end: false,
            canceled_at: nil,
            renews_at: nil

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      plan_id: fetch(map, :planId) || "free",
      plan_name: fetch(map, :planName) || "Anticeil Free Tier",
      status: fetch(map, :status) || "none",
      boost_slots: to_int(fetch(map, :boostSlots)),
      billing_cycle: fetch(map, :billingCycle) || "month",
      cancel_at_period_end: fetch(map, :cancelAtPeriodEnd) == true,
      canceled_at: fetch(map, :canceledAt),
      renews_at: fetch(map, :renewsAt)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = sub) do
    %{
      "planId" => sub.plan_id,
      "planName" => sub.plan_name,
      "status" => sub.status,
      "boostSlots" => sub.boost_slots,
      "billingCycle" => sub.billing_cycle,
      "cancelAtPeriodEnd" => sub.cancel_at_period_end,
      "canceledAt" => sub.canceled_at,
      "renewsAt" => sub.renews_at
    }
  end

  @spec paid?(t()) :: boolean()
  def paid?(%__MODULE__{plan_id: plan_id}), do: plan_id != "free"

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
