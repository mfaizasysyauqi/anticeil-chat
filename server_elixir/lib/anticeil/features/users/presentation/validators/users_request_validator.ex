defmodule Anticeil.Features.Users.Presentation.Validators.UsersRequestValidator do
  @moduledoc "Validasi & normalisasi payload pengguna."

  import Ecto.Changeset

  @profile_types %{username: :string, displayName: :string, email: :string, password: :string}

  @spec validate_profile_fields(map() | nil) :: map()
  def validate_profile_fields(params) do
    {%{}, @profile_types}
    |> cast(params || %{}, [:username, :displayName, :email, :password])
    |> apply_changes()
    |> Map.new(fn {key, value} -> {to_string(key), value} end)
  end

  @spec normalize_username(term()) :: String.t()
  def normalize_username(raw) do
    raw
    |> to_string()
    |> String.trim()
    |> String.replace(~r/^@+/, "")
    |> String.downcase()
  end

  @spec valid_email?(term()) :: boolean()
  def valid_email?(email), do: Regex.match?(~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, to_string(email))
end
