defmodule Anticeil.Features.Media.Presentation.Validators.MediaUploadValidator do
  @moduledoc "Validasi schemaless untuk payload upload media."

  import Ecto.Changeset

  @types %{
    filename: :string,
    mimeType: :string,
    base64: :string,
    scope: :string,
    colonyId: :string,
    channelId: :string,
    messageId: :string
  }

  @spec validate_upload(map() | nil) :: map()
  def validate_upload(params) do
    params = params || %{}

    sanitized =
      {%{}, @types}
      |> cast(params, Map.keys(@types))
      |> apply_changes()
      |> Map.new(fn {key, value} -> {to_string(key), value} end)

    Map.merge(params, sanitized)
  end

  @spec valid_scope?(term()) :: boolean()
  def valid_scope?(scope), do: scope in ["personal", "colony", "asset"]
end
