defmodule Anticeil.Features.Connectors.Presentation.Validators.GithubMcpValidator do
  import Ecto.Changeset

  @types %{
    action: :string,
    owner: :string,
    repo: :string,
    path: :string,
    query: :string,
    title: :string,
    body: :string
  }

  @spec validate(map()) :: {:ok, map()}
  def validate(params) when is_map(params) do
    changeset =
      {%{}, @types}
      |> cast(params, Map.keys(@types))

    {:ok, apply_changes(changeset)}
  end
end
