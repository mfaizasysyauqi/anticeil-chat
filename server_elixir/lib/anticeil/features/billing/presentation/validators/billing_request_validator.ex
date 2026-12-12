defmodule Anticeil.Features.Billing.Presentation.Validators.BillingRequestValidator do
  @moduledoc "Validasi schemaless untuk payload billing."

  import Ecto.Changeset

  @payment_method_types %{
    name: :string,
    type: :string,
    provider: :string,
    details: :string,
    accountNumber: :string,
    isDefault: :boolean
  }

  @spec validate_payment_method(map() | nil) :: map()
  def validate_payment_method(params) do
    params = params || %{}

    sanitized =
      {%{}, @payment_method_types}
      |> cast(params, [:name, :type, :provider, :details, :accountNumber, :isDefault])
      |> apply_changes()
      |> Map.new(fn {key, value} -> {to_string(key), value} end)

    Map.merge(params, sanitized)
  end

  @spec valid_email?(term()) :: boolean()
  def valid_email?(email), do: Regex.match?(~r/^[^\s@]+@[^\s@]+\.[^\s@]+$/, to_string(email))
end
