defmodule Anticeil.Shared.ChangesetHelpers do
  @moduledoc """
  Helper changeset schemaless untuk validasi input request di layer presentation.
  """

  import Ecto.Changeset

  @spec cast_params(map() | nil, map(), keyword()) :: Ecto.Changeset.t()
  def cast_params(params, types, opts \\ []) when is_map(types) do
    permitted = Keyword.get(opts, :permitted, Map.keys(types))
    required = Keyword.get(opts, :required, [])
    required_message = Keyword.get(opts, :required_message, "can't be blank")

    {%{}, types}
    |> cast(params || %{}, permitted)
    |> validate_required(required, message: required_message)
  end

  @spec errors_to_map(Ecto.Changeset.t()) :: map()
  def errors_to_map(%Ecto.Changeset{} = changeset) do
    traverse_errors(changeset, fn {message, opts} ->
      Regex.replace(~r/%\{(\w+)\}/, message, fn _, key ->
        opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string()
      end)
    end)
  end

  @spec put_error_if(Ecto.Changeset.t(), boolean(), atom(), String.t()) :: Ecto.Changeset.t()
  def put_error_if(%Ecto.Changeset{} = changeset, true, field, message) do
    add_error(changeset, field, message)
  end

  def put_error_if(%Ecto.Changeset{} = changeset, false, _field, _message), do: changeset

  @spec valid_to_map(Ecto.Changeset.t()) :: {:ok, map()} | {:error, Ecto.Changeset.t()}
  def valid_to_map(%Ecto.Changeset{} = changeset) do
    if changeset.valid? do
      {:ok, apply_changes(changeset)}
    else
      {:error, changeset}
    end
  end
end
