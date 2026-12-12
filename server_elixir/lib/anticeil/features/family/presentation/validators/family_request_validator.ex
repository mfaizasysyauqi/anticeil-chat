defmodule Anticeil.Features.Family.Presentation.Validators.FamilyRequestValidator do
  @moduledoc "Validasi schemaless untuk payload Family Center."

  import Ecto.Changeset

  @connect_types %{username: :string, inviteCode: :string, role: :string}
  @report_types %{targetSummary: :string, reason: :string, category: :string}

  @spec validate_connect(map() | nil) :: map()
  def validate_connect(params) do
    params = params || %{}

    sanitized =
      {%{}, @connect_types}
      |> cast(params, [:username, :inviteCode, :role])
      |> apply_changes()
      |> to_string_map()

    params
    |> Map.merge(sanitized)
    |> Map.put("role", if(Map.get(params, "role") == "guardian", do: "guardian", else: "teen"))
  end

  @spec validate_report(map() | nil) :: {:ok, map()} | {:error, map()}
  def validate_report(params) do
    params = params || %{}

    changeset =
      {%{}, @report_types}
      |> cast(params, [:targetSummary, :reason, :category])
      |> validate_required([:targetSummary, :reason])

    if changeset.valid? do
      {:ok, Map.merge(params, changeset |> apply_changes() |> to_string_map())}
    else
      {:error, Anticeil.Shared.ChangesetHelpers.errors_to_map(changeset)}
    end
  end

  defp to_string_map(map) when is_map(map) do
    Map.new(map, fn {key, value} -> {to_string(key), value} end)
  end
end
