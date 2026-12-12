defmodule Anticeil.Features.Family.Domain.Entities.FamilyLink do
  @moduledoc """
  Entitas tautan wali-remaja Family Center. Murni Elixir: struct, typespec dan
  konversi map tanpa ketergantungan Ecto/Phoenix/Plug.
  """

  alias Anticeil.Features.Family.Types

  @type t :: %__MODULE__{
          id: String.t() | nil,
          guardian_id: String.t() | nil,
          teen_id: String.t() | nil,
          initiated_by: String.t() | nil,
          status: String.t(),
          screen_time: map(),
          spending_cap: map(),
          safeguards: map(),
          paired_at: String.t() | nil,
          created_at: String.t() | nil,
          updated_at: String.t() | nil
        }

  defstruct [
    :id,
    :guardian_id,
    :teen_id,
    :initiated_by,
    :paired_at,
    :created_at,
    :updated_at,
    status: "pending",
    screen_time: %{},
    spending_cap: %{},
    safeguards: %{}
  ]

  @spec new(map() | nil) :: t()
  def new(nil), do: %__MODULE__{}

  def new(map) when is_map(map) do
    %__MODULE__{
      id: fetch(map, :id),
      guardian_id: fetch(map, :guardianId),
      teen_id: fetch(map, :teenId),
      initiated_by: fetch(map, :initiatedBy),
      status: fetch(map, :status) || "pending",
      screen_time: Types.normalize_screen_time(fetch(map, :screenTime)),
      spending_cap: Types.normalize_spending_cap(fetch(map, :spendingCap)),
      safeguards: Types.normalize_safeguards(fetch(map, :safeguards)),
      paired_at: fetch(map, :pairedAt),
      created_at: fetch(map, :createdAt),
      updated_at: fetch(map, :updatedAt)
    }
  end

  @spec to_map(t()) :: map()
  def to_map(%__MODULE__{} = link) do
    %{
      "id" => link.id,
      "guardianId" => link.guardian_id,
      "teenId" => link.teen_id,
      "initiatedBy" => link.initiated_by,
      "status" => link.status,
      "screenTime" => link.screen_time,
      "spendingCap" => link.spending_cap,
      "safeguards" => link.safeguards,
      "pairedAt" => link.paired_at,
      "createdAt" => link.created_at,
      "updatedAt" => link.updated_at
    }
  end

  defp fetch(map, key) do
    cond do
      Map.has_key?(map, key) -> map[key]
      Map.has_key?(map, to_string(key)) -> map[to_string(key)]
      true -> nil
    end
  end
end
