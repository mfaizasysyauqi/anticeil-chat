defmodule Anticeil.Features.Overlay.Presentation.Validators.OverlayReportValidator do
  import Ecto.Changeset

  @types %{
    category: :string,
    title: :string,
    description: :string,
    diagnostics: :map
  }

  @spec validate(map()) :: {:ok, map()} | {:error, Ecto.Changeset.t()}
  def validate(params) when is_map(params) do
    changeset =
      {%{}, @types}
      |> cast(params, Map.keys(@types))
      |> validate_required([:description], message: "Deskripsi masalah overlay harus diisi")
      |> validate_length(:description, max: 4000)

    if changeset.valid? do
      {:ok, apply_changes(changeset)}
    else
      {:error, changeset}
    end
  end

  def errors(%Ecto.Changeset{} = changeset) do
    traverse_errors(changeset, fn {message, opts} ->
      Regex.replace(~r/%\{(\w+)\}/, message, fn _, key ->
        opts |> Keyword.get(String.to_existing_atom(key), key) |> to_string()
      end)
    end)
  end
end
