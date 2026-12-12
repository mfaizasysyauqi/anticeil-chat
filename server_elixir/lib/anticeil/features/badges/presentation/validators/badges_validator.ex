defmodule Anticeil.Features.Badges.Presentation.Validators.BadgesValidator do
  @moduledoc "Validasi schemaless untuk payload badge (preferensi, seen, telemetry)."

  import Ecto.Changeset

  @preference_types %{hiddenBadges: {:array, :string}, badgeOrder: {:array, :string}}
  @telemetry_types %{kind: :string, deltaSeconds: :integer, gameName: :string, appId: :string}

  @spec validate_preferences(map() | nil) :: %{optional(atom()) => term()}
  def validate_preferences(params) do
    {%{}, @preference_types}
    |> cast(params || %{}, [:hiddenBadges, :badgeOrder])
    |> apply_changes()
    |> Enum.reject(fn {_key, value} -> is_nil(value) end)
    |> Map.new()
  end

  @spec validate_seen(map() | nil) :: [String.t()]
  def validate_seen(params) do
    {%{}, %{badgeIds: {:array, :string}}}
    |> cast(params || %{}, [:badgeIds])
    |> apply_changes()
    |> Map.get(:badgeIds)
    |> List.wrap()
  end

  @spec validate_telemetry(map() | nil) :: %{optional(atom()) => term()}
  def validate_telemetry(params) do
    {%{}, @telemetry_types}
    |> cast(params || %{}, [:kind, :deltaSeconds, :gameName, :appId])
    |> validate_inclusion(:kind, ["game", "stream"])
    |> apply_changes()
    |> Enum.reject(fn {_key, value} -> is_nil(value) end)
    |> Map.new()
  end
end
